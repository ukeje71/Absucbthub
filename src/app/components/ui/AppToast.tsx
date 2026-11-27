import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "./button";

export type ToastVariant = "error" | "success" | "warning" | "info";

type AppToastProps = {
  variant: ToastVariant;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  onDismiss: () => void;
};

const variantStyles: Record<
  ToastVariant,
  { Icon: LucideIcon; classes: string; iconClass: string }
> = {
  error: {
    Icon: AlertCircle,
    classes: "border-l-destructive",
    iconClass: "text-destructive",
  },
  success: {
    Icon: CheckCircle2,
    classes: "border-l-primary",
    iconClass: "text-primary",
  },
  warning: {
    Icon: AlertTriangle,
    classes: "border-l-secondary",
    iconClass: "text-secondary",
  },
  info: {
    Icon: Info,
    classes: "border-l-secondary",
    iconClass: "text-secondary",
  },
};

export function AppToast({
  variant,
  title,
  description,
  action,
  onDismiss,
}: AppToastProps) {
  const { Icon, classes, iconClass } = variantStyles[variant];

  return (
    <div
      className={`app-toast app-toast--${variant} relative flex items-center gap-3 rounded-lg border border-border border-l-4 bg-card p-3.5 text-card-foreground shadow-lg ${classes}`}
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
    >
      <div className="app-toast__main flex min-w-0 flex-1 items-start gap-3">
        <Icon
          aria-hidden="true"
          className={`mt-0.5 size-5 shrink-0 ${iconClass}`}
        />
        <div className="app-toast__content min-w-0">
          <p className="text-sm font-semibold leading-snug">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <div className="app-toast__controls flex shrink-0 items-center">
        {action && (
          <Button
            type="button"
            size="sm"
            className="app-toast__action text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Dismiss notification"
        className="app-toast__close h-7 w-7 text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        onClick={onDismiss}
      >
        <X aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
