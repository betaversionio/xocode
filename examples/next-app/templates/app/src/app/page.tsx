export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">{{ inputs.name }}</h1>
      <p className="text-neutral-600">Edit this page to get started:</p>
      <code className="rounded bg-neutral-200 px-2 py-1">apps/{{ inputs.name }}/src/app/page.tsx</code>
    </main>
  );
}
