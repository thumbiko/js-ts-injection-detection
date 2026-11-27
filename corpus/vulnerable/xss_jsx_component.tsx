// Vulnerable: tainted prop crosses a React component boundary into dangerouslySetInnerHTML.
function Greeting({ name }: { name: string }) {
  return <div dangerouslySetInnerHTML={{ __html: name }} />;
}
export const App = () => <Greeting name={req.query.name} />;
