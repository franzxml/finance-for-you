"use client";

import { messages } from "../lib/i18n";

import { CircleAlert } from "lucide-react";
import { PageHeading } from "../components/page-heading";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeading title={messages.couldNotLoadThePage} />
      <div className="panel state-panel">
        <CircleAlert size={25} aria-hidden="true" />
        <p>{messages.somethingWentWrongWhileLoading}</p>
        <button className="button secondary" type="button" onClick={reset}>
          {messages.tryAgain}
        </button>
      </div>
    </>
  );
}
