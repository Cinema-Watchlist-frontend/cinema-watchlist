(() => {
  const initialRoute = document.body.dataset.initialRoute;
  const indexUrl = new URL("../index.html", window.location.href);

  async function startPage() {
    const response = await fetch(indexUrl);
    if (!response.ok) throw new Error(`Could not load the shared application shell (${response.status}).`);

    const indexDocument = new DOMParser().parseFromString(await response.text(), "text/html");
    const stylesheetLoads = [];
    for (const sourceLink of indexDocument.head.querySelectorAll('link[rel="icon"], link[rel="stylesheet"]')) {
      const link = sourceLink.cloneNode();
      link.href = new URL(sourceLink.getAttribute("href"), indexUrl).href;
      if (link.rel === "stylesheet") {
        stylesheetLoads.push(new Promise(resolve => {
          link.onload = resolve;
          link.onerror = resolve;
        }));
      }
      document.head.append(link);
    }
    await Promise.all(stylesheetLoads);

    const shell = document.createElement("div");
    shell.innerHTML = indexDocument.body.innerHTML;
    shell.querySelectorAll("script").forEach(script => script.remove());
    document.body.replaceChildren(...Array.from(shell.childNodes));
    if (initialRoute) document.body.dataset.initialRoute = initialRoute;

    for (const sourceScript of indexDocument.querySelectorAll("body script[src]")) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = new URL(sourceScript.getAttribute("src"), indexUrl).href;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Could not load ${sourceScript.getAttribute("src")}.`));
        document.body.append(script);
      });
    }
  }

  startPage().catch(error => {
    const main = document.createElement("main");
    main.className = "page";
    const section = document.createElement("section");
    section.className = "empty-state";
    const heading = document.createElement("h1");
    heading.textContent = "Could not open this page";
    const message = document.createElement("p");
    message.textContent = error.message;
    const link = document.createElement("a");
    link.className = "button primary";
    link.href = "../index.html";
    link.textContent = "Return to Mythic Cinema";
    section.append(heading, message, link);
    main.append(section);
    document.body.replaceChildren(main);
    console.error("Page entry failed:", error);
  });
})();
