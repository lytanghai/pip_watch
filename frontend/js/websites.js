
/* =====================================
   WEBSITE BOOKMARKS
===================================== */

const websiteElements = {
    toggle: document.getElementById("websiteToggle"),
    close: document.getElementById("websiteClose"),
    drawer: document.getElementById("websiteDrawer"),
    overlay: document.getElementById("websiteOverlay"),
    list: document.getElementById("websiteList")
};

const websiteIcons = {
    chart: "📈",
    calendar: "📅",
    landmark: "🏛️",
    newspaper: "📰",
    globe: "🌐"
};


/* =====================================
   RENDER WEBSITES
===================================== */

function renderWebsites() {
    const websites = window.PIPWATCH_WEBSITES || [];

    if (!websiteElements.list) return;

    websiteElements.list.innerHTML = "";

    websites.forEach(website => {
        let url;

        try {
            url = new URL(website.url);
        } catch {
            console.warn("Invalid website URL:", website.url);
            return;
        }

        // Only allow external HTTP/HTTPS websites.
        if (!["http:", "https:"].includes(url.protocol)) {
            console.warn("Unsupported website protocol:", website.url);
            return;
        }

        const link = document.createElement("a");

        link.className = "website-item";
        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const icon = document.createElement("span");
        icon.className = "website-item-icon";
        icon.textContent = websiteIcons[website.icon] || "🌐";

        const info = document.createElement("span");
        info.className = "website-item-info";

        const name = document.createElement("span");
        name.className = "website-item-name";
        name.textContent = website.name;

        const description = document.createElement("span");
        description.className = "website-item-description";
        description.textContent = website.description || url.hostname;

        const arrow = document.createElement("span");
        arrow.className = "website-item-arrow";
        arrow.textContent = "↗";

        info.append(name, description);
        link.append(icon, info, arrow);

        websiteElements.list.appendChild(link);
    });
}


/* =====================================
   OPEN / CLOSE DRAWER
===================================== */

function openWebsiteDrawer() {
    websiteElements.drawer?.classList.add("active");
    websiteElements.overlay?.classList.add("active");
}

function closeWebsiteDrawer() {
    websiteElements.drawer?.classList.remove("active");
    websiteElements.overlay?.classList.remove("active");
}


/* =====================================
   EVENT LISTENERS
===================================== */

websiteElements.toggle?.addEventListener(
    "click",
    openWebsiteDrawer
);

websiteElements.close?.addEventListener(
    "click",
    closeWebsiteDrawer
);

websiteElements.overlay?.addEventListener(
    "click",
    closeWebsiteDrawer
);

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeWebsiteDrawer();
    }
});


/* =====================================
   INITIALIZATION
===================================== */

renderWebsites();
