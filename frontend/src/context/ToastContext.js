import { AlertCircle, CheckCircle2, Info, X } from "lucide-react-native";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius, shadow } from "../theme";

const ToastContext = createContext(null);
const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info };
const ICON_COLORS = { success: "#4ADE80", error: "#F87171", info: "#93C5FD" };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message, type = "info", duration = 3500) => {
      if (!message) return;
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, message, type }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((timer) => clearTimeout(timer));
  }, []);

  const toast = useMemo(
    () => ({
      show,
      success: (message) => show(message, "success"),
      error: (message) => show(message, "error", 5000),
      info: (message) => show(message, "info"),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

function ToastStack({ toasts, onDismiss }) {
  const insets = useSafeAreaInsets();
  if (!toasts.length) return null;
  return (
    <View pointerEvents="box-none" style={[styles.stack, { top: insets.top + 8 }]} accessibilityLiveRegion="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </View>
  );
}

function ToastItem({ toast, onDismiss }) {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [anim]);
  const Icon = ICONS[toast.type] || Info;
  return (
    <Animated.View
      accessibilityRole="alert"
      style={[
        styles.toast,
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] },
      ]}
    >
      <Icon size={18} color={ICON_COLORS[toast.type] || ICON_COLORS.info} />
      <Text style={styles.text}>{toast.message}</Text>
      <Pressable
        onPress={() => onDismiss(toast.id)}
        hitSlop={8}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
      >
        <X size={16} color={colors.white} />
      </Pressable>
    </Animated.View>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}

const styles = StyleSheet.create({
  stack: { position: "absolute", left: 16, right: 16, zIndex: 100, gap: 8, alignItems: "center" },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    maxWidth: 420,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 8,
    backgroundColor: colors.ink,
    borderRadius: radius.sm,
    ...shadow.raised,
  },
  text: { flex: 1, color: colors.white, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  close: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
});
