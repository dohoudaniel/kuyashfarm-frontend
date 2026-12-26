/**
 * A page's facts for search engines, as JSON-LD (A4 FSEC-11).
 *
 * It is data: the browser never runs it. React writes a script's text as it
 * is, so every `<` is spelled `\u003c`, which JSON reads back as `<`: a
 * product named `</script>` stays inside.
 */
export function StructuredData({ data }: { data: object }) {
  return <script type="application/ld+json">{JSON.stringify(data).replace(/</g, "\\u003c")}</script>;
}
