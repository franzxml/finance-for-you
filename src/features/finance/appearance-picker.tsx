"use client";

import { messages } from "../../lib/i18n";

import { useId, useState } from "react";
import { Ellipsis } from "lucide-react";
import {
  financeColors,
  financeIcons,
  type FinanceColor,
  type FinanceIcon,
} from "./appearance";
import { AppearanceIcon, colorLabels, iconOptions } from "./appearance-ui";

const walletIcons = [
  "home",
  "education",
  "plane",
  "laptop",
  "heart",
  "shopping",
  "car",
] as const;
const categoryIcons = [
  "cart",
  "food",
  "car",
  "education",
  "heart",
  "home",
  "briefcase",
] as const;
const iconTints = [
  "green",
  "purple",
  "blue",
  "yellow",
  "pink",
  "purple",
  "blue",
] as const;

export function AppearancePicker({
  entity,
  initialIcon,
  initialColor,
  error,
}: {
  entity: "wallet" | "category";
  initialIcon?: FinanceIcon | null;
  initialColor?: FinanceColor | null;
  error?: string;
}) {
  const featured: readonly FinanceIcon[] =
    entity === "wallet" ? walletIcons : categoryIcons;
  const [showAll, setShowAll] = useState(
    () => !!initialIcon && !featured.includes(initialIcon),
  );
  const [icon, setIcon] = useState(initialIcon ?? "");
  const [color, setColor] = useState(initialColor ?? "");
  const id = useId();
  const icons = showAll
    ? [...featured, ...financeIcons.filter((name) => !featured.includes(name))]
    : featured;

  return (
    <fieldset
      className="appearance-picker"
      tabIndex={error ? -1 : undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? id : undefined}
    >
      <legend>{messages.iconAndColourOptional}</legend>
      <div
        className="appearance-options"
        role="group"
        aria-label={messages.icon}
      >
        {icons.map((name, index) => (
          <button
            className="appearance-option"
            type="button"
            key={name}
            data-finance-color={iconTints[index % iconTints.length]}
            aria-label={iconOptions[name].label}
            aria-pressed={icon === name}
            title={iconOptions[name].label}
            onClick={() => setIcon(icon === name ? "" : name)}
          >
            <AppearanceIcon name={name} />
          </button>
        ))}
        <button
          className="appearance-option appearance-more"
          type="button"
          aria-label={
            showAll ? messages.showFewerIcons : messages.showMoreIcons
          }
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          <Ellipsis size={21} aria-hidden="true" />
        </button>
      </div>
      <div
        className="appearance-colors"
        role="group"
        aria-label={messages.colour}
      >
        {financeColors.map((name) => (
          <button
            className="color-option"
            type="button"
            key={name}
            data-finance-color={name}
            aria-label={colorLabels[name]}
            aria-pressed={color === name}
            title={colorLabels[name]}
            onClick={() => setColor(color === name ? "" : name)}
          />
        ))}
        {(icon || color) && (
          <button
            className="appearance-reset"
            type="button"
            onClick={() => {
              setIcon("");
              setColor("");
            }}
          >
            {messages.useDefault}
          </button>
        )}
      </div>
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="color" value={color} />
      {error && (
        <small className="field-error" id={id}>
          {error}
        </small>
      )}
    </fieldset>
  );
}
