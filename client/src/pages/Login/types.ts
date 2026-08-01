export interface Feature {
  id: string;
  label: string;
  tag: string;
  heading: string;
  sub: string;
  preview: React.ReactNode;
}

export interface NavLink {
  label: string;
  href: string;
}
