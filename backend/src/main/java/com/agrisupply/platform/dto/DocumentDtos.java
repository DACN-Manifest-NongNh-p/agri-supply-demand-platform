package com.agrisupply.platform.dto;

/** Guides, questions and terms the admin publishes (ADM-11, ADM-12). */
public final class DocumentDtos {

    private DocumentDtos() {
    }

    public enum Kind { GUIDE, FAQ, TERMS, PRIVACY }
}
