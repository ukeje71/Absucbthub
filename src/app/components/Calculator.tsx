import { useCallback, useEffect, useRef, useState } from "react";
import { Calculator as CalculatorIcon, Delete } from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

const MAX_EXPRESSION_LENGTH = 256;

function evaluateExpression(expression: string): number {
  let position = 0;

  const skipWhitespace = () => {
    while (/\s/.test(expression[position] ?? "")) position += 1;
  };

  const parsePrimary = (depth = 0): number => {
    if (depth > 64) throw new Error("Expression is too deeply nested");
    skipWhitespace();

    if (expression[position] === "(") {
      position += 1;
      const value = parseExpression(depth + 1);
      skipWhitespace();
      if (expression[position] !== ")") throw new Error("Missing closing parenthesis");
      position += 1;
      return value;
    }

    const start = position;
    let hasDigit = false;
    while (/\d/.test(expression[position] ?? "")) {
      hasDigit = true;
      position += 1;
    }
    if (expression[position] === ".") {
      position += 1;
      while (/\d/.test(expression[position] ?? "")) {
        hasDigit = true;
        position += 1;
      }
    }
    if (!hasDigit) throw new Error("Expected a number");

    if (expression[position] === "e" || expression[position] === "E") {
      position += 1;
      if (expression[position] === "+" || expression[position] === "-") {
        position += 1;
      }
      const exponentStart = position;
      while (/\d/.test(expression[position] ?? "")) position += 1;
      if (position === exponentStart) throw new Error("Invalid exponent");
    }

    const value = Number(expression.slice(start, position));
    if (!Number.isFinite(value)) throw new Error("Invalid number");
    return value;
  };

  const parseUnary = (depth: number): number => {
    skipWhitespace();
    if (expression[position] === "+" || expression[position] === "-") {
      const operator = expression[position++];
      const value = parseUnary(depth);
      return operator === "-" ? -value : value;
    }
    return parsePrimary(depth);
  };

  const parseTerm = (depth: number): number => {
    let value = parseUnary(depth);
    while (true) {
      skipWhitespace();
      const operator = expression[position];
      if (operator !== "*" && operator !== "/") return value;
      position += 1;
      const right = parseUnary(depth);
      if (operator === "/" && right === 0) throw new Error("Cannot divide by zero");
      value = operator === "*" ? value * right : value / right;
      if (!Number.isFinite(value)) throw new Error("Result is out of range");
    }
  };

  const parseExpression = (depth: number): number => {
    let value = parseTerm(depth);
    while (true) {
      skipWhitespace();
      const operator = expression[position];
      if (operator !== "+" && operator !== "-") return value;
      position += 1;
      const right = parseTerm(depth);
      value = operator === "+" ? value + right : value - right;
      if (!Number.isFinite(value)) throw new Error("Result is out of range");
    }
  };

  const value = parseExpression(0);
  skipWhitespace();
  if (position !== expression.length) throw new Error("Unexpected input");
  return value;
}

const calculatorKeys = [
  { label: "AC", ariaLabel: "Clear", action: "clear" },
  { label: "(", ariaLabel: "Open parenthesis", action: "(" },
  { label: ")", ariaLabel: "Close parenthesis", action: ")" },
  { label: "÷", ariaLabel: "Divide", action: "/" },
  { label: "7", ariaLabel: "7", action: "7" },
  { label: "8", ariaLabel: "8", action: "8" },
  { label: "9", ariaLabel: "9", action: "9" },
  { label: "×", ariaLabel: "Multiply", action: "*" },
  { label: "4", ariaLabel: "4", action: "4" },
  { label: "5", ariaLabel: "5", action: "5" },
  { label: "6", ariaLabel: "6", action: "6" },
  { label: "−", ariaLabel: "Subtract", action: "-" },
  { label: "1", ariaLabel: "1", action: "1" },
  { label: "2", ariaLabel: "2", action: "2" },
  { label: "3", ariaLabel: "3", action: "3" },
  { label: "+", ariaLabel: "Add", action: "+" },
  { label: ".", ariaLabel: "Decimal point", action: "." },
  { label: "0", ariaLabel: "0", action: "0" },
  { label: "backspace", ariaLabel: "Backspace", action: "backspace" },
  { label: "=", ariaLabel: "Equals", action: "equals" },
];

export function Calculator() {
  const [isOpen, setIsOpen] = useState(false);
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const displayRef = useRef<HTMLDivElement>(null);
  const expressionRef = useRef<HTMLDivElement>(null);

  const handleAction = useCallback((action: string) => {
    if (action === "clear") {
      setExpression("");
      setResult(null);
      return;
    }
    if (action === "backspace") {
      setExpression((current) => current.slice(0, -1));
      setResult(null);
      return;
    }
    if (action === "equals") {
      try {
        if (!expression.trim() || expression.length > MAX_EXPRESSION_LENGTH) {
          throw new Error("Invalid expression");
        }
        setResult(String(evaluateExpression(expression)));
      } catch {
        setResult("Error");
      }
      return;
    }

    const isOperator = action === "+" || action === "-" || action === "*" || action === "/";
    const startsNewExpression = result !== null && !isOperator;
    const base = result !== null && isOperator && result !== "Error"
      ? result
      : startsNewExpression
        ? ""
        : expression;

    let next = base;
    if (isOperator && /[+\-*/]$/.test(next) && action !== "-") {
      next = `${next.slice(0, -1)}${action}`;
    } else {
      next += action;
    }

    setResult(null);
    if (next.length <= MAX_EXPRESSION_LENGTH) {
      setExpression(next);
    } else {
      setResult("Error");
    }
  }, [expression, result]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      let action: string | null = null;
      if (/^\d$/.test(event.key) || ["+", "-", "*", "/", ".", "(", ")"].includes(event.key)) {
        action = event.key;
      } else if (event.key === "Enter" || event.key === "=") {
        action = "equals";
      } else if (event.key === "Backspace") {
        action = "backspace";
      }
      if (action) {
        event.preventDefault();
        handleAction(action);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleAction, isOpen]);

  useEffect(() => {
    expressionRef.current?.scrollTo({ left: expressionRef.current.scrollWidth });
  }, [expression, result]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          aria-label="Open calculator"
          className="border-primary/20 bg-accent text-primary hover:bg-accent/80"
        >
          <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto rounded-lg bg-card p-5 text-card-foreground sm:p-6 [&_[data-slot=dialog-close]]:text-primary"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          displayRef.current?.focus();
        }}
      >
        <DialogHeader className="mb-2">
          <DialogTitle className="text-foreground">Calculator</DialogTitle>
        </DialogHeader>
        <div
          ref={displayRef}
          tabIndex={0}
          aria-label="Calculator display"
          aria-live="polite"
          className="flex min-h-32 flex-col items-end justify-end overflow-hidden rounded-lg border border-primary bg-card px-4 py-3 text-right outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div
            ref={expressionRef}
            className="w-full overflow-x-auto whitespace-nowrap text-xl text-muted-foreground"
          >
            {expression.replaceAll("*", "×").replaceAll("/", "÷").replaceAll("-", "−")}
            {result !== null && expression ? " =" : ""}
          </div>
          {result !== null && (
            <div className="w-full overflow-x-auto whitespace-nowrap text-3xl font-semibold text-foreground">
              {result}
            </div>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2 sm:gap-3" aria-label="Calculator keys">
          {calculatorKeys.map(({ label, ariaLabel, action }) => (
            <button
              key={action}
              type="button"
              aria-label={ariaLabel}
              onClick={() => handleAction(action)}
              className={`flex min-h-14 items-center justify-center rounded-lg border-2 border-primary/70 bg-accent text-xl font-semibold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                action === "equals"
                  ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                  : ""
              }`}
            >
              {action === "backspace" ? (
                <Delete className="h-6 w-6" aria-hidden="true" />
              ) : (
                label
              )}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
