import { useEffect } from "react";

interface DocumentMetaOptions {
  title: string;
  description?: string;
  noindex?: boolean;
}

export function useDocumentMeta({
  title,
  description,
  noindex = false,
}: DocumentMetaOptions) {
  useEffect(() => {
    document.title = title;

    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute("content", noindex ? "noindex, nofollow" : "index, follow");

    if (description) {
      let descMeta = document.querySelector('meta[name="description"]');
      if (!descMeta) {
        descMeta = document.createElement("meta");
        descMeta.setAttribute("name", "description");
        document.head.appendChild(descMeta);
      }
      descMeta.setAttribute("content", description);
    }
  }, [title, description, noindex]);
}
