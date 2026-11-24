/**
 * GridStreak — Rule Cards Component
 *
 * Displays the rules the player must satisfy, with visual indicators
 * for satisfied vs. unsatisfied rules.
 */

import type { Rule } from '../core/types.js';
import type { RuleCheckResult } from '../core/validator.js';

interface RuleCardsProps {
  rules: Rule[];
  ruleChecks: RuleCheckResult[];
}

export function RuleCards({ rules, ruleChecks }: RuleCardsProps) {
  // Build a lookup of check results by rule id
  const checksMap = new Map<string, RuleCheckResult>();
  for (const check of ruleChecks) {
    checksMap.set(check.rule.id, check);
  }

  return (
    <div className="w-full max-w-md space-y-2">
      {rules.map((rule) => {
        const check = checksMap.get(rule.id);
        const satisfied = check?.satisfied ?? false;

        return (
          <div
            key={rule.id}
            className={`flex items-start gap-3 p-3 rounded-lg border transition-all duration-300 ${
              satisfied
                ? 'bg-emerald-900/30 border-emerald-700/50'
                : 'bg-slate-800/50 border-slate-700/50'
            }`}
          >
            {/* Status icon */}
            <div className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
              satisfied
                ? 'bg-emerald-500 text-white'
                : 'bg-amber-500 text-white'
            }`}>
              {satisfied ? '✓' : '!'}
            </div>

            {/* Rule text */}
            <div className="flex-1">
              <p className={`text-sm ${
                satisfied ? 'text-emerald-300 line-through' : 'text-slate-200'
              }`}>
                {rule.description}
              </p>
              {check?.explanation && !satisfied && (
                <p className="text-xs text-amber-400/80 mt-1">
                  {check.explanation}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
