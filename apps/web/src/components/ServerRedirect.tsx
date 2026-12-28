import { useEffect } from "react";
import { PageLoading } from "./PageStates";

export default function ServerRedirect({
  to,
  replace = true,
}: {
  to: string;
  replace?: boolean;
}) {
  useEffect(() => {
    if (replace) window.location.replace(to);
    else window.location.assign(to);
  }, [replace, to]);

  return (
    <PageLoading
      title="Opening your page"
      description="Loading the latest server-rendered page."
    />
  );
}
