function doPost(e) {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);

    // Append row: Date, Name, Phone, Messenger ID
    sheet.appendRow([
        data.date,
        data.name,
        data.phone,
        data.messengerId
    ]);

    return ContentService.createTextOutput("Success").setMimeType(ContentService.MimeType.TEXT);
}
