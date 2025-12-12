import TelegramBot from "node-telegram-bot-api";
import {PublicKey} from '@solana/web3.js';
import axios from "axios";

let swappingFrom = '';
let FromAddress = '';
let toAddress = '';
let userState: Record<number, string> = {}; 
let swappingInto = '';
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "8212946437:AAH4ItmEK-mnhgtyueqdaqepdkjyyytwqdqugiutqehojisapouwjpkdva1FzVO4j0BmTiueCJSlSE7lE";
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

bot.onText(/\/start/, async (msg, match) => {
  const chatId = msg.chat.id;  
  await bot.sendMessage(chatId,'Hi there!!! \nHow May i help you 😇', {
    reply_markup: {
      inline_keyboard: [
          [{ text: "Swap my token 🪙", callback_data: "swap_coin" }],
        ],
    }
  });
});

bot.on('message', async (msg) => {
  // console.log("msg",msg);
  const chatId = msg.chat.id;
  const addressString = msg?.text || '';
  // const solAddress = addressString.slice(0,3).toLowerCase().includes("sol");
  // const usdcAddress = addressString.slice(0,4).toLowerCase().includes("usdc");
  if(userState[chatId] === "WAITING_FOR_AMOUNT"){
    askQuote(chatId,msg.text);
  }else if(userState[chatId] === "SOLANA_ADDRESS"){
    handleSolana(addressString,chatId);
  }else if(userState[chatId] === "USDC_ADDRESS"){
    handleUsdc(addressString,chatId);
  }else{
    if(addressString !== '/start'){
      bot.sendMessage(chatId,`Please Enter a Valid Response`);
    }
  }

});

bot.on("callback_query", async (query) => {
  const chatId = query?.message!.chat.id;

  if(query?.data === 'swap_coin'){
    await bot.sendMessage(chatId,'Choose the token you want to swap from',{
      reply_markup:{
        inline_keyboard:[
          [{ text: "Solana 🪙", callback_data: "fromSol" }],
        ]
      }
    });
  }

  if(query?.data === 'fromSol'){
    swappingFrom = 'solana';
    await bot.sendMessage(chatId,'Enter Your Solana Address');
    userState[chatId] = "SOLANA_ADDRESS";
  }

  if(query?.data === 'intoUsdc'){
    swappingInto = 'usdc';
    await bot.sendMessage(chatId,'Enter Your USDC Address');
    userState[chatId] = "USDC_ADDRESS";
  }

  // if(query?.data === 'get_quote'){
  //   fetchQuote(chatId);
  // }
});


async function askAmount(chatId:any){
  const sent = await bot.sendMessage(chatId,'Enter the amount to get the quote:');
  userState[chatId] = "WAITING_FOR_AMOUNT";
}


function validateSolAddress(address: string) {
  try {
    let pubkey = new PublicKey(address);
    let isSolana = PublicKey.isOnCurve(pubkey.toBuffer());
    return isSolana;
  } catch (error) {
    return false;
  }
} 

function handleSolana(addressString:string,chatId:any){
  const validSolAddress = validateSolAddress(addressString);
  if(!validSolAddress){
    bot.sendMessage(chatId,'Please Enter a Solana Valid Address!!!');
    return;
  }
  FromAddress = addressString;
  bot.sendMessage(chatId,'Choose the exchange token', {
    reply_markup: {
      inline_keyboard: [
          [{ text: "USDC 🪙", callback_data: "intoUsdc" }],
        ],
    }
  });
}


function handleUsdc(addressString:string,chatId:any){
  toAddress = addressString;
  askAmount(chatId);
}

async function askQuote(chatId: any, amount: any) {
  const SOL_MINT = "So11111111111111111111111111111111111111112";
  const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

  const inputMint = swappingFrom === "solana" ? SOL_MINT : "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const outputMint = swappingInto === "usdc" ? USDC_MINT : "So11111111111111111111111111111111111111112";

  const mintDecimals: any = {
    [SOL_MINT]: 9,
    [USDC_MINT]: 6,
  };

  const rawAmount = BigInt(Math.floor(Number(amount) * 10 ** mintDecimals[inputMint!])).toString();

  const params = {
    inputMint,
    outputMint,
    amount: rawAmount
  };

  try {
    const response = await axios.get(
      "https://lite-api.jup.ag/swap/v1/quote",
      { params }
    );

    console.log("Jupiter quote:", response.data);

    const amount = formatAmount(response?.data?.routePlan[0]?.swapInfo?.outAmount,mintDecimals[outputMint]);

    await bot.sendMessage(chatId, `Quote received \n You'll Recieve ${amount} ${swappingInto} after swapping`);
    userState[chatId] = "";

  } catch (error: any) {
    console.error("QUOTE ERROR:", error.response?.data || error.message);
    await bot.sendMessage(chatId, `Error fetching quote: ${error.response?.data?.error}`);
    userState[chatId] = "";
  }
}


function formatAmount(raw: string, decimals: number) {
  return (Number(raw) / 10 ** decimals).toFixed(2);
}

