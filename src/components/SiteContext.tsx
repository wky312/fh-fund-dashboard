"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type Contact } from "@/lib/siteSettings";

const ContactCtx = createContext<Contact>(DEFAULT_SETTINGS.contact);

/** 把後台設定的聯絡資訊（LINE、開戶連結…）提供給 client 元件（Header、底部列、各處「我想了解」按鈕） */
export function SiteProvider({ contact, children }: { contact: Contact; children: ReactNode }) {
  return <ContactCtx.Provider value={contact}>{children}</ContactCtx.Provider>;
}
export const useContact = () => useContext(ContactCtx);
