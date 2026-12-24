import process from 'node:process'
import { Bot } from 'grammy'

export const bot = new Bot(process.env.BOT_TOKEN!)
