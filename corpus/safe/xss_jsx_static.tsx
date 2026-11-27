// Safe: component receives a constant prop.
function Badge({ label }: { label: string }) {
  return <span dangerouslySetInnerHTML={{ __html: label }} />;
}
export const A = () => <Badge label="New" />;
