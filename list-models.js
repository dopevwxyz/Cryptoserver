const axios = require('axios');
const dotenv = require('dotenv');
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

axios.get(
  `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
)
.then(res => {
  console.log(res.data.models.map(m => m.name).join('\n'));
})
.catch(err => {
  console.log("ERROR");
  console.error(err.response ? JSON.stringify(err.response.data, null, 2) : err.message);
});
