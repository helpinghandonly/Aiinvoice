import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";

export async function POST(request: NextRequest) {
  try {
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY;
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;

    // Check if configuration is missing
    const missingVars = [];
    if (!clientEmail) missingVars.push("GOOGLE_CLIENT_EMAIL");
    if (!privateKey) missingVars.push("GOOGLE_PRIVATE_KEY");
    if (!spreadsheetId) missingVars.push("GOOGLE_SHEETS_ID");

    if (missingVars.length > 0) {
      return NextResponse.json(
        {
          error: "Google Sheets integration is not fully configured.",
          details: `Missing environment variables: ${missingVars.join(", ")}. Please configure these in your .env.local file. Remember to share your Google Sheet with the service account email.`,
          isConfigured: false
        },
        { status: 400 }
      );
    }

    const { invoice } = await request.json();

    if (!invoice) {
      return NextResponse.json(
        { error: "No invoice data provided." },
        { status: 400 }
      );
    }

    // Format the private key correctly (replace literal \n characters with actual newlines)
    const formattedPrivateKey = privateKey!.replace(/\\n/g, "\n");

    // Initialize Google Auth
    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: clientEmail,
        private_key: formattedPrivateKey,
      },
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const sheets = google.sheets({ version: "v4", auth });

    // Format data row
    const timestamp = new Date().toLocaleString();
    const invoiceNumber = invoice.invoice_number || "-";
    const invoiceDate = invoice.invoice_date || "-";
    const dueDate = invoice.due_date || "-";
    const vendorName = invoice.vendor_name || "-";
    const billToName = invoice.bill_to_name || "-";
    const grandTotal = invoice.grand_total || "-";
    const currency = invoice.currency || "-";
    
    // Create a compact list of line items
    const lineItemsSummary = invoice.line_items && Array.isArray(invoice.line_items)
      ? invoice.line_items.map((item: { description?: string | null; quantity?: string | number | null; unit_price?: string | number | null }) => {
          const desc = item.description || "Item";
          const qty = item.quantity ? `x${item.quantity}` : "";
          const price = item.unit_price ? `@ ${item.unit_price}` : "";
          return `${desc} ${qty} ${price}`.trim();
        }).join(" | ")
      : "-";

    const notes = invoice.notes || "-";

    const rowData = [
      timestamp,
      invoiceNumber,
      invoiceDate,
      dueDate,
      vendorName,
      billToName,
      grandTotal,
      currency,
      lineItemsSummary,
      notes
    ];

    // Append to the first sheet using the range "A:J"
    const response = await sheets.spreadsheets.values.append({
      spreadsheetId: spreadsheetId,
      range: "A:J",
      valueInputOption: "RAW",
      requestBody: {
        values: [rowData],
      },
    });

    return NextResponse.json({
      success: true,
      message: "Successfully exported invoice details to Google Sheets.",
      updatedRange: response.data.updates?.updatedRange
    });

  } catch (error) {
    console.error("Google Sheets Export Error:", error);
    
    // Provide user-friendly guidance on standard permission issues
    let userMessage = "Failed to export data to Google Sheets.";
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage.includes("permission")) {
      userMessage = "Permission denied. Make sure you shared the Google Sheet with the service account client email as an Editor.";
    } else if (errorMessage.includes("notFound")) {
      userMessage = "Google Sheet not found. Please verify the GOOGLE_SHEETS_ID is correct.";
    }

    return NextResponse.json(
      {
        error: userMessage,
        details: errorMessage,
        isConfigured: true
      },
      { status: 500 }
    );
  }
}
