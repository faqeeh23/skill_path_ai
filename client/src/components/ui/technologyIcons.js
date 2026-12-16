import {
  faAngular, faCss3Alt, faFigma, faGitAlt, faGithub, faHtml5, faJs, faLaravel, faLinux,
  faNodeJs, faPhp, faPython, faReact,
} from "@fortawesome/free-brands-svg-icons";
import {
  faCode, faDatabase, faDiagramProject, faFlask, faGlobe, faHashtag, faLeaf, faPlug,
  faRoute, faServer, faShieldHalved, faUniversalAccess, faWindowMaximize,
} from "@fortawesome/free-solid-svg-icons";

const iconLibrary = "https://cdn.jsdelivr.net/npm/devicon@2.18.0/icons";

const technologies = {
  react: { name: "React", icon: faReact, library: "react" },
  laravel: { name: "Laravel", icon: faLaravel, library: "laravel" },
  angular: { name: "Angular", icon: faAngular, library: "angular" },
  node: { name: "Node.js", icon: faNodeJs, library: "nodejs" },
  python: { name: "Python", icon: faPython, library: "python" },
  javascript: { name: "JavaScript", icon: faJs, library: "javascript" },
  typescript: { name: "TypeScript", icon: faCode, library: "typescript" },
  html: { name: "HTML5", icon: faHtml5, library: "html5" },
  css: { name: "CSS3", icon: faCss3Alt, library: "css3" },
  php: { name: "PHP", icon: faPhp, library: "php" },
  figma: { name: "Figma", icon: faFigma, library: "figma" },
  linux: { name: "Linux", icon: faLinux, library: "linux" },
  github: { name: "GitHub", icon: faGithub, library: "github" },
  git: { name: "Git", icon: faGitAlt, library: "git" },
  mysql: { name: "MySQL", icon: faDatabase, library: "mysql" },
  sqlserver: { name: "SQL Server", icon: faDatabase, library: "microsoftsqlserver" },
  postgresql: { name: "PostgreSQL", icon: faDatabase, library: "postgresql" },
  mongodb: { name: "MongoDB", icon: faLeaf, library: "mongodb" },
  sql: { name: "SQL", icon: faDatabase },
  csharp: { name: "C#", icon: faHashtag, library: "csharp" },
  dotnet: { name: ".NET", icon: faServer, library: "dotnetcore" },
  express: { name: "Express", icon: faRoute, library: "express" },
  django: { name: "Django", icon: faServer, library: "django", variant: "plain" },
  fastapi: { name: "FastAPI", icon: faPlug, library: "fastapi" },
  web: { name: "Web", icon: faGlobe },
  browser: { name: "Browser", icon: faWindowMaximize },
  a11y: { name: "Accessibility", icon: faUniversalAccess },
  api: { name: "API", icon: faPlug },
  security: { name: "Security", icon: faShieldHalved },
  delivery: { name: "Delivery", icon: faServer },
  integration: { name: "Integration", icon: faDiagramProject },
  testing: { name: "Testing", icon: faFlask },
  code: { name: "Development", icon: faCode },
};

const aliases = {
  js: "javascript",
  html5: "html",
  css3: "css",
  nodejs: "node",
  "node-js": "node",
  "c#": "csharp",
  "-net": "dotnet",
  "asp-net-core": "dotnet",
  http: "web",
  "api-design": "api",
  "web-security": "security",
  "frontend-security": "security",
  "fullstack-integration": "integration",
  "frontend-delivery": "testing",
  "react-hooks": "react",
  "angular-reactivity": "angular",
  "sql-server": "sqlserver",
  microsoftsqlserver: "sqlserver",
  "aspnet-core": "dotnet",
  dotnetcore: "dotnet",
  "mern-persistence": "mongodb",
  "node-sql": "postgresql",
  djangorest: "django",
};

const patterns = [
  [/\bangular\b/, "angular"],
  [/\breact\b|\bhooks\b|use-state|use-effect|use-context/, "react"],
  [/\blaravel\b/, "laravel"],
  [/\bfastapi\b/, "fastapi"],
  [/\bdjango\b/, "django"],
  [/\bmongodb\b|\bmongo\b|\bmongoose\b/, "mongodb"],
  [/\bpostgres(?:ql)?\b/, "postgresql"],
  [/\bmysql\b/, "mysql"],
  [/sql-server|microsoftsqlserver|\bt-sql\b/, "sqlserver"],
  [/\bcsharp\b|\bc#/, "csharp"],
  [/\bdotnet\b|\baspnet\b|asp-net|\bnet-core\b/, "dotnet"],
  [/\bexpress\b/, "express"],
  [/\bnode(?:js)?\b/, "node"],
  [/\bpython\b|\bmachine\b|\bml\b/, "python"],
  [/\btypescript\b|^ts-/, "typescript"],
  [/\bjavascript\b|\bjs\b|\bfunctions\b|\barrays\b/, "javascript"],
  [/\bhtml\b|\bsemantic\b|\bforms\b/, "html"],
  [/\bcss\b|\blayout\b|\bcontrast\b/, "css"],
  [/\bphp\b/, "php"],
  [/\bgithub\b/, "github"],
  [/\bgit\b/, "git"],
  [/\bfigma\b|\bux\b|\bwireframe\b|prototyp/, "figma"],
  [/\bsecurity\b|\bdefense\b/, "security"],
  [/\blinux\b|\bnetworks\b/, "linux"],
  [/\bsql\b|\bdata\b|\bvisualization\b/, "sql"],
  [/\bcomponents\b/, "react"],
  [/\bdesign\b/, "figma"],
];

export function technologyIcon(value) {
  const technology = String(value ?? "").trim().toLowerCase().split("/", 1)[0].replace(/[ .]+/g, "-");
  const exact = Object.hasOwn(aliases, technology) ? aliases[technology] : technology;
  const known = Object.hasOwn(technologies, exact);
  const key = known ? exact : (patterns.find(([pattern]) => pattern.test(technology))?.[1] ?? "code");
  const brand = technologies[key];
  const url = known && brand.library
    ? `${iconLibrary}/${brand.library}/${brand.library}-${brand.variant ?? "original"}.svg`
    : null;

  return { key, name: brand.name, icon: brand.icon, url };
}
