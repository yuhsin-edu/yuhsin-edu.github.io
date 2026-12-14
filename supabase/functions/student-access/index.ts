import { createHandler } from './handler.js';

Deno.serve(createHandler({
  projectUrl: Deno.env.get('SUPABASE_URL'),
  publicKey: Deno.env.get('SUPABASE_ANON_KEY'),
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  // 舊網址保留一段時間：還開著舊分頁的使用者不會突然無法登入。
  allowedOrigins: ['https://yuhsin-edu.github.io', 'https://ck1020974.github.io'],
}));
