import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { assetUrl } from "../api/client";
import { avatarPalette, fonts } from "../theme";
import { initials } from "../utils/format";

// Same name -> same colour pair, matching the web app's hash.
export function paletteFor(name = "") {
  let hash = 0;
  for (const ch of name || "") hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return avatarPalette[hash % avatarPalette.length];
}

export default function Avatar({ name, src, size = 40 }) {
  // Remember which photo failed, not just that one did: a newly uploaded photo must show.
  const [failedSrc, setFailedSrc] = useState(null);
  const box = { width: size, height: size, borderRadius: size / 2 };
  const uri = src && src !== failedSrc ? assetUrl(src) : null;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.base, box]}
        accessibilityLabel={name}
        onError={() => setFailedSrc(src)}
      />
    );
  }
  const { bg, fg } = paletteFor(name);
  return (
    <View style={[styles.base, box, { backgroundColor: bg }]} accessibilityElementsHidden importantForAccessibility="no">
      <Text style={[styles.text, { color: fg, fontSize: Math.round(size * 0.36) }]}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 },
  text: { fontFamily: fonts.bold },
});
