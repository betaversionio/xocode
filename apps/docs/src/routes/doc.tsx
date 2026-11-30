import { Fragment, type ReactNode } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { Link, data, useLoaderData, type LoaderFunctionArgs, type MetaFunction } from "react-router";
import { toJsxRuntime, type Components } from "hast-util-to-jsx-runtime";
import { loadPage } from "@/lib/docs.server";
import { DocsLayout } from "@/components/layout";
import { Callout, Code } from "@/components/ui";

/** Runs at build time for every page listed in react-router.config.ts. */
export async function loader({ params }: LoaderFunctionArgs) {
  const result = await loadPage(params.slug ?? "");
  if (!result) throw data(null, { status: 404 });
  return result;
}

const SITE = "xo Docs";

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  if (!data) return [{ title: `Page not found · ${SITE}` }];
  const title = `${data.page.title} · ${SITE}`;
  return [
    { title },
    { name: "description", content: data.page.description },
    { property: "og:title", content: title },
    { property: "og:description", content: data.page.description },
    { property: "og:type", content: "article" },
  ];
};

type Props = Record<string, unknown> & { children?: ReactNode };

/** Internal links use the router (and its basename); others are plain anchors. */
function DocLink({ href = "", children, ...rest }: Props & { href?: string }) {
  if (href.startsWith("/")) {
    return (
      <Link to={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

function CodeBlock(props: Props) {
  return (
    <Code code={props["data-code"] as string} lang={props["data-lang"] as string} title={props["data-title"] as string | undefined}>
      {props.children}
    </Code>
  );
}

function CalloutBlock(props: Props) {
  return (
    <Callout type={props["data-type"] as "note" | "tip" | "warning"} title={props["data-title"] as string | undefined}>
      {props.children}
    </Callout>
  );
}

const components = { a: DocLink, codeblock: CodeBlock, callout: CalloutBlock } as unknown as Partial<Components>;

export default function DocPage() {
  const { page, prev, next, headings, tree } = useLoaderData<typeof loader>();
  return (
    <DocsLayout page={page} prev={prev} next={next} headings={headings}>
      {toJsxRuntime(tree, { Fragment, jsx, jsxs, components })}
    </DocsLayout>
  );
}
