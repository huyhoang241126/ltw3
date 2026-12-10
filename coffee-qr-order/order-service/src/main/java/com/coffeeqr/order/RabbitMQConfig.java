package com.coffeeqr.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.DefaultJackson2JavaTypeMapper;
import org.springframework.amqp.support.converter.Jackson2JavaTypeMapper;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình RabbitMQ cho order-service: topic exchange coffee.events, queue nhận đồng bộ trạng thái bếp và JSON converter.
 */
@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE_NAME = "coffee.events";
    public static final String ORDER_CREATED_ROUTING_KEY = "order.created";
    public static final String ORDER_KITCHEN_STATUS_QUEUE = "order.kitchen-status.queue";
    public static final String KITCHEN_STATUS_CHANGED_ROUTING_KEY = "kitchen.ticket.status-changed";

    @Bean
    public TopicExchange coffeeEventsExchange() {
        return new TopicExchange(EXCHANGE_NAME, true, false);
    }

    @Bean
    public Queue orderKitchenStatusQueue() {
        return QueueBuilder.durable(ORDER_KITCHEN_STATUS_QUEUE).build();
    }

    @Bean
    public Binding orderKitchenStatusBinding(Queue orderKitchenStatusQueue, TopicExchange coffeeEventsExchange) {
        return BindingBuilder.bind(orderKitchenStatusQueue)
                .to(coffeeEventsExchange)
                .with(KITCHEN_STATUS_CHANGED_ROUTING_KEY);
    }

    @Bean
    public MessageConverter jackson2JsonMessageConverter() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

        Jackson2JsonMessageConverter converter = new Jackson2JsonMessageConverter(mapper);
        DefaultJackson2JavaTypeMapper typeMapper = new DefaultJackson2JavaTypeMapper();
        typeMapper.setTypePrecedence(Jackson2JavaTypeMapper.TypePrecedence.INFERRED);
        converter.setJavaTypeMapper(typeMapper);
        return converter;
    }

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory, MessageConverter messageConverter) {
        RabbitTemplate template = new RabbitTemplate(connectionFactory);
        template.setMessageConverter(messageConverter);
        return template;
    }
}
