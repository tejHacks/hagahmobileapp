// Web and tests have no home-screen widgets. The real ones are
// VerseWidget.ios.tsx and VerseWidget.android.tsx.
export type VerseWidgetProps = { reference: string; text: string };

const VerseWidget: {
  updateSnapshot(props: VerseWidgetProps): void;
  updateTimeline?(entries: { date: Date; props: VerseWidgetProps }[]): void;
} | null = null;

export default VerseWidget;
