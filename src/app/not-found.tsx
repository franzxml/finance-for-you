import { messages } from "../lib/i18n";
import Link from "next/link";
import { PageHeading } from "../components/page-heading";

export default function NotFound() {
  return (
    <>
      <PageHeading title={messages.pageNotFound} />
      <div className="panel state-panel">
        <Link href="/" className="button primary">
          {messages.goToDashboard}
        </Link>
      </div>
    </>
  );
}
