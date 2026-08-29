declare module "react-simple-maps" {
  import * as React from "react";

  export interface GeographyProps {
    geography: any;
    style?: {
      default?: React.CSSProperties;
      hover?: React.CSSProperties;
      pressed?: React.CSSProperties;
    };
    onClick?: (event: React.MouseEvent<SVGPathElement>) => void;
    onMouseEnter?: (event: React.MouseEvent<SVGPathElement>) => void;
    onMouseLeave?: (event: React.MouseEvent<SVGPathElement>) => void;
  }

  export const ComposableMap: React.ComponentType<any>;

  export const Geographies: React.ComponentType<{
    geography: string | object;
    children: (props: {
      geographies: any[];
    }) => React.ReactNode;
  }>;

  export const Geography: React.ComponentType<GeographyProps>;

  export const Marker: React.ComponentType<{
    coordinates: [number, number];
    children?: React.ReactNode;
  }>;
}