import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const FB_VERIFY_TOKEN = Deno.env.get("FB_VERIFY_TOKEN");
const FB_PAGE_ACCESS_TOKEN = Deno.env.get("FB_PAGE_ACCESS_TOKEN");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY")!;
const GOOGLE_SHEETS_URL = Deno.env.get("GOOGLE_SHEETS_URL");

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const EGYPTIAN_PHONE_REGEX = /^(010|011|012|015)\d{8}$/;

// Cache settings for 1 minute to avoid excessive DB reads
let cachedSettings: any = null;
let lastCacheUpdate = 0;

async function getBotSettings() {
  const now = Date.now();
  if (cachedSettings && (now - lastCacheUpdate < 60000)) {
    return cachedSettings;
  }
  
  const { data } = await supabase
    .from("bot_settings")
    .select("*")
    .eq("id", "default")
    .single();
  
  if (data) {
    cachedSettings = data;
    lastCacheUpdate = now;
  }
  return data || {
    welcome_text: "أهلاً بك.. تحب أساعدك إزاي النهاردة؟",
    quick_replies: [
      { content_type: "text", title: "📅 حجز موعد", payload: "BTN_BOOKING" },
      { content_type: "text", title: "❓ استفسار أو شكوى", payload: "BTN_INQUIRY" },
    ],
    system_prompt: "أنت مساعد ذكي في عيادة دكتور محمد النجار للأسنان. رد بأسلوب مصري ودي ومحترم واستخدم ايموجي."
  };
}

serve(async (req) => {
  const { method } = req;
  const url = new URL(req.url);

  if (method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    if (mode === "subscribe" && token === FB_VERIFY_TOKEN) {
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  if (method === "POST") {
    const body = await req.json();

    if (body.object === "page") {
      const settings = await getBotSettings();

      for (const entry of body.entry) {
        if (!entry.messaging) continue;
        
        for (const webhook_event of entry.messaging) {
          try {
            const sender_id = webhook_event.sender?.id;
            if (!sender_id) {
              console.log("No sender ID found in event, skipping.");
              continue;
            }
            console.log(`Processing event from ${sender_id}`);

            if (webhook_event.postback) {
              const payload = webhook_event.postback.payload;
              console.log(`Received postback: ${payload}`);
              if (payload === "GET_STARTED") {
                await updateSessionState(sender_id, "idle", {});
                await sendMessengerMessage(sender_id, settings.welcome_text, settings.quick_replies);
              }
              continue;
            }

            if (webhook_event.message) {
              const message_text = webhook_event.message.text || "";
              const quick_reply_payload = webhook_event.message.quick_reply?.payload;
              console.log(`Received message: "${message_text}" | Payload: ${quick_reply_payload}`);

              // Ignore messages without text unless it's a quick reply
              if (!message_text && !quick_reply_payload) {
                console.log("Empty message received, ignoring.");
                continue;
              }

              const session = await getSessionState(sender_id);
              const current_step = session.current_step;
              const temp_data = session.temp_data || {};

              if (quick_reply_payload === "GET_STARTED" || message_text === "رجوع") {
                await updateSessionState(sender_id, "idle", {});
                await sendMessengerMessage(sender_id, settings.welcome_text, settings.quick_replies);
                continue;
              }

              switch (current_step) {
                case "idle":
                  if (quick_reply_payload === "BTN_BOOKING") {
                    await updateSessionState(sender_id, "awaiting_name", temp_data);
                    await sendMessengerMessage(sender_id, "ممكن الاسم بالكامل؟ ✍️");
                  } else if (quick_reply_payload === "BTN_INQUIRY") {
                    await updateSessionState(sender_id, "ai_chat", temp_data);
                    await sendMessengerMessage(sender_id, "اتفضل اسألني، أنا معاك.. 😊");
                  } else {
                    await sendMessengerMessage(sender_id, settings.welcome_text, settings.quick_replies);
                  }
                  break;

                case "awaiting_name":
                  if (!message_text) {
                    await sendMessengerMessage(sender_id, "من فضلك اكتب الاسم بالكامل..");
                    break;
                  }
                  temp_data.name = message_text;
                  await updateSessionState(sender_id, "awaiting_phone", temp_data);
                  await sendMessengerMessage(sender_id, `تشرفنا يا ${message_text}! ممكن رقم الموبايل لتأكيد الحجز؟ 📱`);
                  break;

                case "awaiting_phone":
                  if (EGYPTIAN_PHONE_REGEX.test(message_text)) {
                    // Change to insert to avoid overwriting previous leads
                    await supabase.from("leads").insert({
                      messenger_id: sender_id,
                      name: temp_data.name,
                      phone: message_text,
                      last_message: "Booking Completed"
                    });

                    if (GOOGLE_SHEETS_URL) {
                      await sendToGoogleSheets(temp_data.name, message_text, sender_id);
                    }

                    await sendMessengerMessage(sender_id, "تم تسجيل الحجز بنجاح! هنتواصل معاك قريباً ✅");
                    await updateSessionState(sender_id, "idle", {});
                    await sendMessengerMessage(sender_id, settings.welcome_text, settings.quick_replies);
                  } else {
                    await sendMessengerMessage(sender_id, "الرقم غير صحيح، من فضلك اكتب رقم موبايل مصري (01xxxxxxxxx)");
                  }
                  break;

                case "ai_chat":
                  const aiReply = await getAIResponse(message_text, settings.system_prompt);
                  const qr = [{ content_type: "text", title: "🔙 العودة للقائمة", payload: "GET_STARTED" }];
                  await sendMessengerMessage(sender_id, aiReply, qr);
                  break;

                default:
                  await sendMessengerMessage(sender_id, settings.welcome_text, settings.quick_replies);
                  break;
              }
            }
          } catch (eventError) {
            console.error("Error processing event:", eventError);
          }
        }
      }
      return new Response("OK", { status: 200 });
    }
  }

  return new Response("Not Found", { status: 404 });
});

async function getSessionState(userId: string) {
  const { data } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("facebook_id", userId)
    .single();
  
  if (!data) {
    const newSession = { facebook_id: userId, current_step: "idle", temp_data: {} };
    await supabase.from("chat_sessions").insert(newSession);
    return newSession;
  }
  return data;
}

async function updateSessionState(userId: string, step: string, data: any) {
  await supabase
    .from("chat_sessions")
    .upsert({ facebook_id: userId, current_step: step, temp_data: data, updated_at: new Date() });
}

async function getAIResponse(message: string, systemPrompt: string) {
  try {
    console.log("Calling Groq AI...");
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message }
        ],
        temperature: 0.1
      })
    });
    
    const data = await response.json();
    if (data.error) {
      console.error("Groq API Error Detail:", JSON.stringify(data.error));
      return "بعتذر، في مشكلة حالياً في التواصل مع الذكاء الاصطناعي.. حاول كمان شوية.";
    }
    const reply = data.choices?.[0]?.message?.content || "معلش، بجمع المعلومة وجاي.. 😅";
    console.log(`AI Reply: ${reply.substring(0, 50)}...`);
    return reply;
  } catch (error) {
    console.error("Fetch Error:", error);
    return "أنا معاك، بس حالياً في مشكلة في الاتصال.. حاول كمان شوية.";
  }
}

async function sendMessengerMessage(recipientId: string, text: string, quickReplies: any[] = []) {
  const payload: any = {
    recipient: { id: recipientId },
    message: { text: text },
  };
  if (quickReplies && quickReplies.length > 0) {
    payload.message.quick_replies = quickReplies;
  }

  console.log(`Sending message to ${recipientId}...`);
  const response = await fetch(`https://graph.facebook.com/v12.0/me/messages?access_token=${FB_PAGE_ACCESS_TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  
  const result = await response.json();
  if (result.error) {
    console.error(`Messenger API Error for ${recipientId}:`, JSON.stringify(result.error));
  } else {
    console.log(`Message sent successfully to ${recipientId}`);
  }
}

async function sendToGoogleSheets(name: string, phone: string, messengerId: string) {
  if (!GOOGLE_SHEETS_URL) return;
  try {
    await fetch(GOOGLE_SHEETS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: new Date().toLocaleString("ar-EG"),
        name,
        phone,
        messengerId,
      }),
    });
    console.log("Lead synced to Google Sheets successfully.");
  } catch (error) {
    console.error("Google Sheets Sync Error:", error);
  }
}
