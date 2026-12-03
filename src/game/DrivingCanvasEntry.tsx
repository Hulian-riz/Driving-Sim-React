import React from 'react';
import { Mode7SkiaView } from './Mode7SkiaView';
import { bakeAllGameAssets } from './structures/spriteBakery';

export default function DrivingCanvasEntry(props: any) {
  const { map, bakedAssetsRef, ...viewProps } = props;

  if (!bakedAssetsRef.current) {
    bakedAssetsRef.current = bakeAllGameAssets({
      worldGrid: map.worldGrid,
      worldProps: map.worldProps,
      mapRows: map.mapRows,
      mapCols: map.mapCols,
      tileSize: map.tileSize,
    });
  }

  return <Mode7SkiaView {...viewProps} bakedAssets={bakedAssetsRef.current} />;
}
