import { handleContactRequest } from '../_contact.mjs';

export async function onRequestPost(context) {
  return handleContactRequest(context);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}
