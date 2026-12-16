import { accountDelete } from './core.mjs';
Deno.serve(accountDelete({
 url:Deno.env.get('SUPABASE_URL'),
 enabled:Deno.env.get('ACCOUNT_DELETE_QA_MODE'),
 fixtureUid:Deno.env.get('ACCOUNT_DELETE_QA_FIXTURE_UID'),
 apiKey:Deno.env.get('SUPABASE_ANON_KEY'),
 serviceKey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
 apple:{
  mode:Deno.env.get('ACCOUNT_DELETE_QA_APPLE_MODE'),
  clientId:Deno.env.get('ACCOUNT_DELETE_QA_APPLE_CLIENT_ID'),
  teamId:Deno.env.get('ACCOUNT_DELETE_QA_APPLE_TEAM_ID'),
  keyId:Deno.env.get('ACCOUNT_DELETE_QA_APPLE_KEY_ID'),
  signingKey:Deno.env.get('ACCOUNT_DELETE_QA_APPLE_SIGNING_PEM'),
  challengeKey:Deno.env.get('ACCOUNT_DELETE_QA_APPLE_CHALLENGE_KEY'),
 },
}));
