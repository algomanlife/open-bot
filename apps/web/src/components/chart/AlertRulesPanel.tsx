"use client";

/**
 * Alert rules: Openfund indicator alert → action. Rules are kept in this
 * browser (localStorage) and only act while routing is armed.
 */
import { OPENFUND_ALERT_TITLES, RULE_ACTIONS, type AlertRule, type RuleAction } from "@/lib/alertRules";

const INDICATORS = [
  { value: "", label: "Any indicator" },
  { value: "Price Action Concepts", label: "Price Action Concepts" },
  { value: "Smart Money Concepts", label: "Smart Money Concepts" }
];

const cell = "w-full rounded-lg border border-line bg-obsidian px-2 py-1.5 text-xs text-ink focus:border-mint focus:outline-none";

export function AlertRulesPanel({ rules, onChange }: { rules: AlertRule[]; onChange: (rules: AlertRule[]) => void }) {
  const update = (id: string, patch: Partial<AlertRule>) =>
    onChange(rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));

  return (
    <section className="of-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ink">Alert rules</h3>
          <p className="mt-1 max-w-xl text-xs text-muted">
            Map an Openfund indicator alert to an order on the chart&apos;s market. Add the indicator from the chart&apos;s
            Indicators menu first; alerts fire on live bars only.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange([
              ...rules,
              { id: crypto.randomUUID(), enabled: false, indicator: "", title: "Bullish BOS", action: "long", reverse: false }
            ])
          }
          className="of-btn border border-line text-ink hover:border-mint"
        >
          + Add rule
        </button>
      </div>

      <datalist id="openfund-alert-titles">
        {OPENFUND_ALERT_TITLES.map((title) => (
          <option key={title} value={title} />
        ))}
      </datalist>

      {rules.length === 0 ? (
        <p className="mt-4 text-xs text-muted">No rules: indicator alerts only appear in the feed.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="text-muted">
              <tr>
                <th className="pb-2 font-normal">On</th>
                <th className="pb-2 font-normal">Indicator</th>
                <th className="pb-2 font-normal">Alert</th>
                <th className="pb-2 font-normal">Action</th>
                <th className="pb-2 font-normal" title="Close the opposite position first">
                  Reverse
                </th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-t border-line">
                  <td className="py-2 pe-2">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(event) => update(rule.id, { enabled: event.target.checked })}
                      className="h-4 w-4 accent-mint"
                      aria-label="Enabled"
                    />
                  </td>
                  <td className="py-2 pe-2">
                    <select value={rule.indicator} onChange={(event) => update(rule.id, { indicator: event.target.value })} className={cell}>
                      {INDICATORS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pe-2">
                    <input
                      list="openfund-alert-titles"
                      value={rule.title}
                      onChange={(event) => update(rule.id, { title: event.target.value })}
                      className={cell}
                    />
                  </td>
                  <td className="py-2 pe-2">
                    <select
                      value={rule.action}
                      onChange={(event) => update(rule.id, { action: event.target.value as RuleAction })}
                      className={cell}
                    >
                      {RULE_ACTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pe-2">
                    <input
                      type="checkbox"
                      checked={rule.reverse}
                      disabled={rule.action === "close_long" || rule.action === "close_short"}
                      onChange={(event) => update(rule.id, { reverse: event.target.checked })}
                      className="h-4 w-4 accent-mint disabled:opacity-30"
                      aria-label="Reverse"
                    />
                  </td>
                  <td className="py-2 text-end">
                    <button
                      type="button"
                      onClick={() => onChange(rules.filter((item) => item.id !== rule.id))}
                      className="text-muted hover:text-negative"
                      aria-label="Delete rule"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
