import { Out } from './Sources'
import reactLicense from './react-license.txt?raw'

export function SoftwareCredits() {
  return (
    <div className="notices">
      <details>
        <summary>React, React DOM and Scheduler <span>MIT license</span></summary>
        <div className="versions"><span>React 19.3.1</span><span>React DOM 19.3.1</span><span>Scheduler 0.28.0</span></div>
        <div className="license">
          {reactLicense.split(/(?<=\n\n)/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </details>
      <details>
        <summary>MapLibre GL JS <span>BSD 3-Clause</span></summary>
        <div className="notice">
          <p>MapLibre GL JS 6.21.0</p>
          <p>Copyright (c) 2023, MapLibre contributors</p>
          <p>MapLibre includes code from Mapbox GL JS v1.13 and earlier, glfx.js and d3-color.</p>
          <Out href={`${import.meta.env.BASE_URL}maplibre-notices.txt`}>Read the full license and bundled software notices (TXT)</Out>
        </div>
      </details>
      <details>
        <summary>IBM Plex Sans <span>OFL 1.1</span></summary>
        <div className="notice">
          <p>Gradvane uses the upright style of IBM Plex Sans from Fontsource.</p>
          <p>Copyright 2019 IBM Corp. All rights reserved.</p>
          <Out href={`${import.meta.env.BASE_URL}ibm-plex-sans-OFL.txt`}>Read the SIL Open Font License and IBM notices (TXT)</Out>
        </div>
      </details>
    </div>
  )
}
