/**
 * The contact form (F2).
 *
 * Fetch a form token when the page loads and send it with the message. The
 * server refuses a token younger than three seconds (a script posting
 * instantly) or older than a day, so fetch it on load, not on submit.
 *
 * `website` is a honeypot: the page hides it and people leave it empty. Send
 * whatever is in it; the server decides.
 */

import { apiClient } from "./client";

export type ContactMessage = {
  name: string;
  email: string;
  topic: string;
  message: string;
  website: string;
  form_token: string;
};

export async function getContactFormToken(): Promise<string> {
  const data = await apiClient.get<{ form_token: string }>("/contact/token/");
  return data.form_token;
}

export function sendContactMessage(body: ContactMessage): Promise<null> {
  return apiClient.post<null>("/contact/", body);
}
