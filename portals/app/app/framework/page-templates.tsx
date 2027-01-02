"use client";

// A named client boundary keeps Next RSC from treating FW's export-star barrel
// as a server-to-client boundary. These are the official runtime components.
export {
  DashboardTemplate,
  DetailPageTemplate,
  FormPageTemplate,
  ListPageTemplate,
  SettingsPageTemplate,
} from "@vxturestudio/app-framework/pages/react";
