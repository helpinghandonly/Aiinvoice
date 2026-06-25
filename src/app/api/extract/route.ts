import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured in the environment variables." },
        { status: 500 }
      );
    }

    // Get the form data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file was uploaded." },
        { status: 400 }
      );
    }

    // Validate file type
    const validTypes = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type. Please upload a PDF or an image (JPG, PNG, JPEG)." },
        { status: 400 }
      );
    }

    // Read file into a buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Initialize Gemini API
    const genAI = new GoogleGenerativeAI(apiKey);
    // Use gemini-1.5-flash as specified
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `You are an expert invoice data extraction system. Extract ALL of the following fields from the provided invoice image or PDF. Return ONLY a valid JSON object with no explanation, no markdown, no code blocks.

JSON structure must be exactly:
{
  "vendor_name": "",
  "vendor_address": "",
  "vendor_email": "",
  "vendor_phone": "",
  "invoice_number": "",
  "invoice_date": "",
  "due_date": "",
  "bill_to_name": "",
  "bill_to_address": "",
  "line_items": [
    {
      "description": "",
      "quantity": "",
      "unit_price": "",
      "total": ""
    }
  ],
  "subtotal": "",
  "tax_rate": "",
  "tax_amount": "",
  "discount": "",
  "grand_total": "",
  "payment_terms": "",
  "notes": "",
  "currency": ""
}

If any field is not found in the invoice, use null for that field. Never guess or hallucinate values.`;

    // Convert file to Gemini generative part format
    const filePart = {
      inlineData: {
        data: buffer.toString("base64"),
        mimeType: file.type,
      },
    };

    // Call Gemini API
    const result = await model.generateContent([filePart, prompt]);
    const response = await result.response;
    const text = response.text();

    // Sanitize output to parse JSON robustness
    let jsonText = text.trim();
    if (jsonText.startsWith("```json")) {
      jsonText = jsonText.substring(7);
    } else if (jsonText.startsWith("```")) {
      jsonText = jsonText.substring(3);
    }
    if (jsonText.endsWith("```")) {
      jsonText = jsonText.substring(0, jsonText.length - 3);
    }
    jsonText = jsonText.trim();

    try {
      const parsedData = JSON.parse(jsonText);
      return NextResponse.json(parsedData);
    } catch (parseError) {
      console.error("Failed to parse JSON from Gemini response:", text, parseError);
      return NextResponse.json(
        { error: "Could not read invoice. Please ensure the image is clear and try again." },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error("Gemini Extraction Error:", error);
    return NextResponse.json(
      { error: "Could not read invoice. Please ensure the image is clear and try again." },
      { status: 500 }
    );
  }
}
