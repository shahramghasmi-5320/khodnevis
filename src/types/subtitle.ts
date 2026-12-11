export type Subtitle = {
  id: string;
  start: number;
  end: number;
  text: string;
};

export type SubtitleStyle = {
  fontFamily: string;
  fontSize: number;
  textColor: string;
  activeColor: string;
  backgroundColor: string;
  opacity: number;
  margin: number;
  shadow: number;
  weight: number;
  position: "bottom" | "top" | "center";
  lineHeight: number;
};

export type SavedProject = {
  id: string;
  name: string;
  updatedAt: number;
  subtitles: Subtitle[];
  style: SubtitleStyle;
  templateId: string;
  videoName?: string;
};
