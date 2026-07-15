// hooks/useDetectPageReload.ts
import { useEffect } from "react";

interface UseDetectPageReloadOptions {
    onReloadDetected?: () => void;
    componentName?: string;
}

const useDetectPageReload = (options?: UseDetectPageReloadOptions) => {
    const { onReloadDetected, componentName } = options || {};

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden") {
                console.log(`Page is being reloaded or closed${componentName ? ` (from ${componentName})` : ''}`);
                sessionStorage.setItem("isPageReloading", "true");
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [componentName]);

    useEffect(() => {
        if (sessionStorage.getItem("isPageReloading")) {
            console.log(`Page was reloaded${componentName ? ` (detected in ${componentName})` : ''}`);
            sessionStorage.removeItem("isPageReloading");

            // Execute the callback if provided
            if (onReloadDetected) {
                onReloadDetected();
            }
        }
    }, [onReloadDetected, componentName]);
};

export default useDetectPageReload;