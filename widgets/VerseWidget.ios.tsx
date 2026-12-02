import { Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, lineLimit, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

export type VerseWidgetProps = { reference: string; text: string };

// Runs inside the widget extension, not the app: everything it uses must be
// declared inside the function (module-level values are not present there).
const VerseWidget = (props: VerseWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const small = env.widgetFamily === "systemSmall";
  const ink = dark ? "#F5F5F5" : "#111111";
  const gold = dark ? "#E2BD62" : "#8A6516";

  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[containerBackground(dark ? "#0A0A0B" : "#FFFFFF", "widget"), widgetURL("hagah://home/home")]}
    >
      <Text modifiers={[font({ size: 10, weight: "bold" }), foregroundStyle(gold)]}>VERSE OF THE DAY</Text>
      <Text modifiers={[font({ size: small ? 14 : 16, design: "serif" }), foregroundStyle(ink), lineLimit(small ? 5 : 4)]}>
        {props.text}
      </Text>
      <Spacer />
      <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle(gold)]}>{props.reference}</Text>
    </VStack>
  );
};

export default createWidget<VerseWidgetProps>("VerseWidget", VerseWidget, {
  reference: "Psalm 23:1",
  text: "The LORD is my shepherd; I shall not want.",
});
