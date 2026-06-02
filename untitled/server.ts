import express from "express";
import path from "path";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import fs from "fs";

const app = express();
const PORT = 3000;
const upload = multer({ dest: "uploads/" });

// Gemini AI setup
const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API: Parse PDF
app.post("/api/parse-pdf", upload.single("pdf"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No PDF uploaded" });
  }

  try {
    console.log("File received:", req.file);
    // Read PDF file as buffer
    const pdfBuffer = fs.readFileSync(req.file.path);
    console.log("PDF buffer size:", pdfBuffer.length);
    
    // Serve file as URL
    const fileUrl = `/uploads/${req.file.filename}`;
    
    const prompt = `You are a professional valve engineering data extractor and validator.
    Analyze the provided valve engineering PDF document.
    Extract the following 11 specifications strictly.
    Return the result as a valid JSON object ONLY, with NO other text.
    Use the following keys:
    "bodySize", "portSize", "trimDesign", "trimType", "ratingAndConnection", "materialBody", "materialTrim", "materialStem", "materialPacking", "bonnetType", "actuatorModelNo", "mfgNo".

    Normalization Rules:
    1. Normalize units: e.g., convert "3 inches" or "3''" to "3\\"" (inch notation).
    2. Data Validation: Ensure "bodySize" (in inches) is numerically greater than or equal to "portSize" (in inches). If the extracted values are reversed, swap them to satisfy bodySize >= portSize.
    3. If a value is not explicitly found, use "N/A".

    Do not include any explanation or markdown formatting, just the raw JSON.`;

    // Call Gemini to analyze the PDF
    const result = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "application/pdf",
                data: pdfBuffer.toString("base64")
              }
            }
          ]
        }
      ]
    });
    
    const text = result.text;
    console.log("Model response:", text);
    if (!text) {
        throw new Error("No text output from model");
    }
    
    // Parse the JSON output from Gemini
    const cleanedText = text.replace(/```json/g, "").replace(/```/g, "").trim();
    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Failed to find JSON in AI output");
    }
    
    const specs = JSON.parse(jsonMatch[0]);
    res.json({ ...specs, pdfUrl: fileUrl });

    
  } catch (error) {
    console.error("Error parsing PDF:", error);
    res.status(500).json({ error: "Failed to parse PDF" });
  }
});

// Serve uploads
app.use('/uploads', express.static('uploads'));

app.post("/api/upload-drawing", upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No image uploaded" });
  }
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ imageUrl });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
