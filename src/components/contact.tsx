import { CONTACT, isFilled } from "@/lib/site";
export const ContactEmail = () => (isFilled(CONTACT.email) ? <a href={`mailto:${CONTACT.email}`} className="link">{CONTACT.email}</a> : <span>{CONTACT.email}</span>);
