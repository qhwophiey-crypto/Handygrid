package com.handygrid.config;

import java.io.IOException;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * Single-origin SPA serving: both frontends live in static resources
 * (main app at the root, dashboard-ts under static/dashboard). Existing
 * files serve directly. Unknown extensionless paths outside /api, /ws,
 * Swagger and API-docs fall back to the owning app's index.html so the
 * client router renders the route (including its designed Not Found
 * page). API and dotted paths keep the normal 404 handling.
 */
@Configuration
public class SpaResourceConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/")
                .resourceChain(false)
                .addResolver(new SpaIndexResolver());
    }

    static class SpaIndexResolver extends PathResourceResolver {

        @Override
        protected Resource getResource(String resourcePath, Resource location) throws IOException {
            Resource resource = super.getResource(resourcePath, location);
            if (resource != null) {
                return resource;
            }
            if (resourcePath.startsWith("api/") || resourcePath.equals("api")
                    || resourcePath.startsWith("ws")
                    || resourcePath.startsWith("swagger")
                    || resourcePath.startsWith("v3/")
                    || resourcePath.equals("error")
                    || resourcePath.contains(".")) {
                return null;
            }
            if (resourcePath.equals("dashboard") || resourcePath.startsWith("dashboard/")) {
                return new ClassPathResource("static/dashboard/index.html");
            }
            return new ClassPathResource("static/index.html");
        }
    }
}
