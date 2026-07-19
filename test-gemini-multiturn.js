const axios = require('axios');
const dotenv = require('dotenv');
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
const systemPromptContent = "Kamu adalah AI Trading Mentor.";

const apiMessages = [
  { role: "user", parts: [{ text: "Berita hari ini" }] }
];

const tools = [
  {
    functionDeclarations: [
      {
        name: "get_crypto_news",
        description: "Ambil berita terbaru",
        parameters: {
          type: "object",
          properties: {
            coin: {
              type: "string",
              description: "Nama koin"
            }
          }
        }
      }
    ]
  }
];

const body = {
  systemInstruction: { role: "system", parts: [{ text: systemPromptContent }] },
  contents: apiMessages,
  tools: tools,
  generationConfig: { temperature: 0.7 }
};

axios.post(
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`,
  body,
  { headers: { 'Content-Type': 'application/json' } }
)
.then(res => {
  const responsePart = res.data.candidates[0].content.parts[0];
  console.log("FIRST RESP", responsePart);
  
  if (responsePart.functionCall) {
    const secondBody = {
      systemInstruction: { role: "system", parts: [{ text: systemPromptContent }] },
      contents: [
        ...apiMessages,
        { role: "model", parts: [responsePart] },
        {
          role: "user",
          parts: [{
            functionResponse: {
              name: "get_crypto_news",
              response: { news: "Bitcoin naik to 100k!" }
            }
          }]
        }
      ],
      generationConfig: { temperature: 0.7 }
    };

    return axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`,
      secondBody,
      { headers: { 'Content-Type': 'application/json' } }
    );
  }
})
.then(res => {
  if (res) console.log("SECOND RESP", res.data.candidates[0].content.parts[0]);
})
.catch(err => {
  console.log("ERROR");
  console.error(err.response ? JSON.stringify(err.response.data, null, 2) : err.message);
});
