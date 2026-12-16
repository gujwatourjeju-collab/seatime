import {verifyQA} from './core.mjs';
Deno.serve(verifyQA({
 origin:Deno.env.get('SUPABASE_URL'),
 mode:Deno.env.get('PLAY_RECEIPT_QA_MODE'),
 sku:Deno.env.get('PLAY_RECEIPT_QA_SKU'),
 uid:Deno.env.get('PLAY_RECEIPT_QA_FIXTURE_UID'),
 sa:Deno.env.get('PLAY_RECEIPT_QA_SERVICE_JSON'),
 api:Deno.env.get('SUPABASE_ANON_KEY'),
 service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
}));
