import { ActivityIndicator, Text, TouchableOpacity } from "react-native";
import { twMerge } from "tailwind-merge";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  className?: string;
  loading?: boolean;
  disabled?: boolean;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  className,
  loading,
  disabled,
}: ButtonProps) {
  const baseStyles =
    "h-12 rounded-xl flex-row items-center justify-center px-6 shadow-sm active:opacity-90";

  const variants = {
    primary: "bg-teal-600",
    secondary: "bg-teal-800",
    outline: "bg-transparent border border-teal-600",
    ghost: "bg-transparent shadow-none",
  };

  const textStyles = {
    primary: "text-white font-bold text-lg",
    secondary: "text-white font-bold text-lg",
    outline: "text-teal-600 font-bold text-lg",
    ghost: "text-teal-600 font-medium text-base",
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      className={twMerge(
        baseStyles,
        variants[variant],
        className,
        (loading || disabled) && "opacity-50",
      )}
      disabled={loading || disabled}
    >
      {loading ? (
        <ActivityIndicator
          color={
            variant === "outline" || variant === "ghost" ? "#0d9488" : "white"
          }
        />
      ) : (
        <Text className={textStyles[variant]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}
