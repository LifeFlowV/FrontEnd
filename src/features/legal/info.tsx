export const OWNER_NAME = 'Alisson dos Anjos de Jesus';
export const CONTACT_EMAIL = 'adosanjos.dev@outlook.com';
export const EFFECTIVE_DATE = '22 de dezembro de 2026';
export const PRIVACY_DATE = '24 de dezembro de 2026';

export function ContactLink() {
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}
