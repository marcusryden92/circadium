package app.circadium.ai;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Slf4j
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(AiProperties.class)
class AiConfig {

    @Bean
    AnthropicUpstream anthropicUpstream(AiProperties properties) {
        if (!properties.configured()) {
            log.warn("ANTHROPIC_API_KEY is not set; the assistant proxy answers 503");
        }
        return new AnthropicHttpUpstream(properties);
    }
}
