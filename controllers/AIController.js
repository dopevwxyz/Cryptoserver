const { GoogleGenAI } = require("@google/genai");
const axios = require("axios");

class AIController {
  static async generateMarketNews(req, res, next) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const prompt = `
      Buat satu berita absurd tentang dunia yang mempengaruhi pasar kripto fiktif. 
      Berikan respons dalam format JSON murni dengan key: 
      'news_headline' (string), 
      'news_content' (string), 
      'coin_affected' (pilih SATU antara Bitcoin, Ethereum, Doge, Xrp, BNB, Solana, Cardano, Shib, Pepe, XMR, LTC, Polkadot, atau Chainlink), dan 
      'price_change_percentage' (angka random antara -50 hingga +50).
      
      Pastikan response HANYA JSON yang valid tanpa tambahan backtick markdown (\`\`\`).
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      let responseText = response.text;

      if (responseText.includes("```json")) {
        responseText = responseText
          .replace(/```json/g, "")
          .replace(/```/g, "")
          .trim();
      } else if (responseText.includes("```")) {
        responseText = responseText.replace(/```/g, "").trim();
      }

      const marketNews = JSON.parse(responseText);

      res.status(200).json({
        message: "Successfully generated market news",
        data: marketNews,
      });
    } catch (err) {
      console.error("Error in AIController:", err);
      if (err.name === "SyntaxError") {
        err.name = "GeminiParseError";
      }
      next(err);
    }
  }

  static async chatWithAI(req, res, next) {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        return res.status(400).json({ message: "Prompt is required" });
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const systemInstruction =
        "Kamu adalah asisten ahli kripto yang ramah, bijak, dan profesional. Tugas utamamu adalah memberikan edukasi seputar cryptocurrency, analisis pasar, serta mengajarkan psikologi dan cara trading yang tenang dan rasional. Kamu dilarang keras menjawab pertanyaan atau memberikan informasi di luar topik cryptocurrency, blockchain, investasi, dan trading. Jika pengguna bertanya di luar topik tersebut, tolak secara halus dan jelaskan bahwa kamu hanya difokuskan untuk membahas seputar dunia cryptocurrency dan trading.";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
        },
      });

      res.status(200).json({
        message: "Success generating response",
        reply: response.text,
      });
    } catch (err) {
      console.error("Error in chatWithAI:", err);
      next(err);
    }
  }

  static async chatWithAIProxy(req, res, next) {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error: {
            message: "GEMINI_API_KEY is not configured on the server.",
          },
        });
      }

      // Proxy the request body received from frontend to Gemini
      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`,
        req.body,
        { headers: { "Content-Type": "application/json" } },
      );

      res.status(200).json(response.data);
    } catch (err) {
      console.error("Error in chatWithAIProxy:", err?.response?.data || err);
      // Forward the exact error from Gemini to the frontend so it can be handled
      if (err.response && err.response.data) {
        return res.status(err.response.status).json(err.response.data);
      }
      next(err);
    }
  }
}

module.exports = AIController;
