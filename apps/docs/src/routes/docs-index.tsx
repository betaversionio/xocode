import { useEffect } from "react";
import { useNavigate } from "react-router";

const TARGET = `${import.meta.env.BASE_URL}docs/introduction`;

// /docs has no page of its own: the static HTML redirects with a meta refresh, the app with navigate().
export const meta = () => [
  { title: "xo Docs" },
  { httpEquiv: "refresh", content: `0; url=${TARGET}` },
  { tagName: "link", rel: "canonical", href: TARGET },
];

export default function DocsIndex() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate("/docs/introduction", { replace: true });
  }, [navigate]);
  return null;
}
