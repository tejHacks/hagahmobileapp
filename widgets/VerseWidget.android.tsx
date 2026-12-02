import { Column, Spacer, Text } from "@expo/ui/jetpack-compose";
import { background, fillMaxSize, paddingAll } from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

export type VerseWidgetProps = { reference: string; text: string };

// Runs inside the widget host, not the app: everything it uses must be
// declared inside the function (module-level values are not present there).
const VerseWidget = (props: VerseWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const ink = dark ? "#F5F5F5" : "#111111";
  const gold = dark ? "#E2BD62" : "#8A6516";

  return (
    <Column
      verticalArrangement="spaceBetween"
      modifiers={[fillMaxSize(), background(dark ? "#0A0A0B" : "#FFFFFF"), paddingAll(16)]}
    >
      <Text color={gold} style={{ fontSize: 10, fontWeight: "bold", letterSpacing: 1.5 }}>
        VERSE OF THE DAY
      </Text>
      <Text color={ink} maxLines={4} style={{ fontSize: 16, fontFamily: "serif" }}>
        {props.text}
      </Text>
      <Spacer />
      <Text color={gold} style={{ fontSize: 11, fontWeight: "600" }}>
        {props.reference}
      </Text>
    </Column>
  );
};

export default createWidget<VerseWidgetProps>("VerseWidget", VerseWidget, {
  reference: "Psalm 23:1",
  text: "The LORD is my shepherd; I shall not want.",
});
