# Map data attribution

- Administrative boundaries: Statistics Korea SGIS, `국가데이터처_SGIS 행정구역 통계 및 경계_20250630`, 2025-06-30. Public data listing: https://www.data.go.kr/data/15129688/fileData.do. The listing states `이용허락범위 제한 없음` (no restriction on permitted use).
- Source shapefiles: `bnd_sigungu_00_2025_2Q` (252 source records) and `bnd_sido_00_2025_2Q` (17 province boundaries), supplied by the user in the SGIS ZIP.
- Display processing: simplified from the supplied shapefiles and converted from Korea 2000 Unified CS (EPSG:5179) to an inline SVG coordinate space. Gu-level polygons are dissolved into their parent city/province where applicable; remaining city and county polygons stay selectable. The resulting map has 167 selectable city/county/province areas.
- The project uses the converted boundary geometry only; it does not contain the original shapefile archives.
