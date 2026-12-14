--
-- PostgreSQL database dump
--

\restrict e2kco3NLSeHanfO5cgSM1P3AFUwGNWhdsgC86tZqaLfJtymsAjXABaJi3G1gYMx

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: kfood_app; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA kfood_app;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account_tokens; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.account_tokens (
    token_hash character varying(64) NOT NULL,
    user_id integer NOT NULL,
    purpose character varying(10) NOT NULL,
    expires_at integer NOT NULL,
    used boolean NOT NULL
);


--
-- Name: alembic_version; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.alembic_version (
    version_num character varying(32) NOT NULL
);


--
-- Name: challenge_missions; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.challenge_missions (
    mission_id integer NOT NULL,
    mission_date character varying(10) NOT NULL,
    food_id integer NOT NULL,
    image_id integer NOT NULL,
    difficulty character varying(16) DEFAULT 'beginner'::character varying NOT NULL
);


--
-- Name: challenge_missions_mission_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.challenge_missions_mission_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: challenge_missions_mission_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.challenge_missions_mission_id_seq OWNED BY kfood_app.challenge_missions.mission_id;


--
-- Name: challenge_records; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.challenge_records (
    record_id integer NOT NULL,
    user_id integer NOT NULL,
    mission_id integer NOT NULL,
    photo_key character varying(80) NOT NULL,
    subscores json NOT NULL,
    total_score double precision NOT NULL,
    exp integer NOT NULL,
    season character varying(10) NOT NULL,
    created_at integer NOT NULL,
    deleted boolean DEFAULT false NOT NULL,
    CONSTRAINT challenge_records_total_score_check CHECK (((total_score >= (0)::double precision) AND (total_score <= (100)::double precision)))
);


--
-- Name: challenge_records_record_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.challenge_records_record_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: challenge_records_record_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.challenge_records_record_id_seq OWNED BY kfood_app.challenge_records.record_id;


--
-- Name: combination_items; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.combination_items (
    combination_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity integer NOT NULL,
    catalog_data json
);


--
-- Name: combination_reviews; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.combination_reviews (
    review_id integer NOT NULL,
    user_id integer NOT NULL,
    combination_id integer NOT NULL,
    rating integer NOT NULL,
    memo text NOT NULL,
    public boolean NOT NULL,
    created_at integer NOT NULL,
    updated_at integer NOT NULL,
    CONSTRAINT ck_combination_review_rating CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: combination_reviews_review_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.combination_reviews_review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: combination_reviews_review_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.combination_reviews_review_id_seq OWNED BY kfood_app.combination_reviews.review_id;


--
-- Name: combinations; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.combinations (
    combination_id integer NOT NULL,
    name character varying(100) NOT NULL,
    description text NOT NULL,
    steps json NOT NULL,
    caution text NOT NULL,
    steps_en json DEFAULT '[]'::json NOT NULL,
    name_en character varying(150) DEFAULT ''::character varying NOT NULL,
    description_en text DEFAULT ''::text NOT NULL,
    caution_en text DEFAULT ''::text NOT NULL,
    source_combination_id integer,
    catalog_data json
);


--
-- Name: combinations_combination_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.combinations_combination_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: combinations_combination_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.combinations_combination_id_seq OWNED BY kfood_app.combinations.combination_id;


--
-- Name: community_comments; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.community_comments (
    comment_id integer NOT NULL,
    user_id integer NOT NULL,
    post_id integer,
    food_id integer,
    body text NOT NULL,
    created_at bigint NOT NULL,
    updated_at bigint NOT NULL,
    CONSTRAINT ck_comment_target CHECK ((((post_id IS NOT NULL) AND (food_id IS NULL)) OR ((post_id IS NULL) AND (food_id IS NOT NULL))))
);


--
-- Name: community_comments_comment_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.community_comments_comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: community_comments_comment_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.community_comments_comment_id_seq OWNED BY kfood_app.community_comments.comment_id;


--
-- Name: community_posts; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.community_posts (
    post_id integer NOT NULL,
    user_id integer NOT NULL,
    title character varying(120) NOT NULL,
    body text NOT NULL,
    created_at bigint NOT NULL,
    updated_at bigint NOT NULL
);


--
-- Name: community_posts_post_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.community_posts_post_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: community_posts_post_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.community_posts_post_id_seq OWNED BY kfood_app.community_posts.post_id;


--
-- Name: content_translations; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.content_translations (
    source_hash character varying(64) NOT NULL,
    language character varying(10) NOT NULL,
    source_text text NOT NULL,
    translated_text text NOT NULL,
    model character varying(100) NOT NULL,
    created_at bigint NOT NULL
);


--
-- Name: convenience_products; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.convenience_products (
    product_id integer NOT NULL,
    brand character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    name_en character varying(100) NOT NULL,
    volume character varying(40) NOT NULL,
    ingredients text NOT NULL,
    image_key character varying(80),
    is_demo boolean NOT NULL,
    volume_en character varying(40) DEFAULT ''::character varying NOT NULL,
    ingredients_en text DEFAULT ''::text NOT NULL,
    catalog_key character varying(150),
    catalog_data json
);


--
-- Name: convenience_products_product_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.convenience_products_product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: convenience_products_product_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.convenience_products_product_id_seq OWNED BY kfood_app.convenience_products.product_id;


--
-- Name: food_images; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.food_images (
    image_id integer NOT NULL,
    food_id integer NOT NULL,
    storage_key character varying(80) NOT NULL,
    source_url text NOT NULL,
    author text NOT NULL,
    license character varying(80) NOT NULL,
    license_url text NOT NULL,
    split_type character varying(15) NOT NULL,
    sha256 character varying(64) NOT NULL,
    display_approved boolean DEFAULT false NOT NULL,
    challenge_level character varying(16) DEFAULT 'beginner'::character varying NOT NULL,
    source_image_id integer,
    source_review json
);


--
-- Name: food_images_image_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.food_images_image_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: food_images_image_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.food_images_image_id_seq OWNED BY kfood_app.food_images.image_id;


--
-- Name: food_ingredients; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.food_ingredients (
    food_id integer NOT NULL,
    ingredient_id integer NOT NULL
);


--
-- Name: food_recipes; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.food_recipes (
    food_id integer NOT NULL,
    steps_ko json NOT NULL,
    steps_en json NOT NULL,
    name_notes text NOT NULL,
    verified boolean NOT NULL,
    name_notes_en text DEFAULT ''::text NOT NULL
);


--
-- Name: foods; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.foods (
    food_id integer NOT NULL,
    name_ko character varying(100) NOT NULL,
    name_en character varying(150) NOT NULL,
    description_ko text NOT NULL,
    description_en text NOT NULL,
    category character varying(30) NOT NULL,
    spice_level integer,
    eating_guide_ko text NOT NULL,
    eating_guide_en text NOT NULL,
    ingredient_summary_ko json NOT NULL,
    ingredient_summary_en json NOT NULL,
    verified boolean NOT NULL,
    is_demo boolean NOT NULL,
    created_at timestamp with time zone NOT NULL,
    source_food_id integer,
    catalog_status character varying(16) DEFAULT 'approved'::character varying NOT NULL,
    CONSTRAINT foods_spice_level_check CHECK (((spice_level >= 0) AND (spice_level <= 5)))
);


--
-- Name: foods_food_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.foods_food_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: foods_food_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.foods_food_id_seq OWNED BY kfood_app.foods.food_id;


--
-- Name: google_identities; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.google_identities (
    subject character varying(255) NOT NULL,
    user_id integer NOT NULL
);


--
-- Name: google_login_flows; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.google_login_flows (
    state_hash character varying(64) NOT NULL,
    proof_hash character varying(64) NOT NULL,
    browser_hash character varying(64),
    verifier character varying(100) NOT NULL,
    nonce character varying(100) NOT NULL,
    status character varying(16) NOT NULL,
    expires_at integer NOT NULL,
    user_id integer
);


--
-- Name: ingredient_substitutions; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.ingredient_substitutions (
    ingredient_id integer NOT NULL,
    substitute_id integer NOT NULL,
    note text NOT NULL,
    note_en text DEFAULT ''::text NOT NULL
);


--
-- Name: ingredients; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.ingredients (
    ingredient_id integer NOT NULL,
    name_ko character varying(100) NOT NULL,
    name_en character varying(100) NOT NULL
);


--
-- Name: ingredients_ingredient_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.ingredients_ingredient_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ingredients_ingredient_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.ingredients_ingredient_id_seq OWNED BY kfood_app.ingredients.ingredient_id;


--
-- Name: region_foods; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.region_foods (
    region_food_id integer NOT NULL,
    region_id integer NOT NULL,
    food_id integer,
    name_ko character varying(100) NOT NULL,
    name_en character varying(100) DEFAULT ''::character varying NOT NULL
);


--
-- Name: region_foods_region_food_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.region_foods_region_food_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: region_foods_region_food_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.region_foods_region_food_id_seq OWNED BY kfood_app.region_foods.region_food_id;


--
-- Name: regions; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.regions (
    region_id integer NOT NULL,
    name_ko character varying(40) NOT NULL,
    name_en character varying(50) NOT NULL,
    map_x integer NOT NULL,
    map_y integer NOT NULL
);


--
-- Name: regions_region_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.regions_region_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: regions_region_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.regions_region_id_seq OWNED BY kfood_app.regions.region_id;


--
-- Name: reviews; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.reviews (
    review_id integer NOT NULL,
    user_id integer NOT NULL,
    food_id integer NOT NULL,
    rating integer,
    memo text NOT NULL,
    public boolean NOT NULL,
    photo_key character varying(80),
    created_at integer NOT NULL,
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: reviews_review_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.reviews_review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reviews_review_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.reviews_review_id_seq OWNED BY kfood_app.reviews.review_id;


--
-- Name: saved_combinations; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.saved_combinations (
    user_id integer NOT NULL,
    combination_id integer NOT NULL
);


--
-- Name: search_sessions; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.search_sessions (
    search_id character varying(36) NOT NULL,
    secret_hash character varying(64) NOT NULL,
    candidates json NOT NULL,
    answers json NOT NULL,
    final_food_id integer,
    expires_at integer NOT NULL
);


--
-- Name: security_audit_logs; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.security_audit_logs (
    audit_id integer NOT NULL,
    user_id integer,
    event character varying(40) NOT NULL,
    created_at integer NOT NULL
);


--
-- Name: security_audit_logs_audit_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.security_audit_logs_audit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: security_audit_logs_audit_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.security_audit_logs_audit_id_seq OWNED BY kfood_app.security_audit_logs.audit_id;


--
-- Name: travel_checks; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.travel_checks (
    check_id integer NOT NULL,
    user_id integer NOT NULL,
    region_food_id integer NOT NULL,
    visited_on character varying(10) NOT NULL,
    place character varying(200) NOT NULL,
    memo text NOT NULL,
    cover_photo_id character varying(36)
);


--
-- Name: travel_checks_check_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.travel_checks_check_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: travel_checks_check_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.travel_checks_check_id_seq OWNED BY kfood_app.travel_checks.check_id;


--
-- Name: travel_photos; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.travel_photos (
    photo_id character varying(36) NOT NULL,
    check_id integer NOT NULL,
    storage_key character varying(80) NOT NULL,
    created_at bigint DEFAULT '0'::bigint NOT NULL
);


--
-- Name: user_credentials; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.user_credentials (
    user_id integer NOT NULL,
    password_hash text NOT NULL,
    failed_count integer NOT NULL,
    locked_until integer NOT NULL
);


--
-- Name: user_foods; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.user_foods (
    user_id integer NOT NULL,
    food_id integer NOT NULL,
    favorite boolean NOT NULL,
    eaten boolean NOT NULL,
    wanted boolean NOT NULL,
    collected boolean NOT NULL
);


--
-- Name: user_grade_history; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.user_grade_history (
    history_id integer NOT NULL,
    user_id integer NOT NULL,
    grade character varying(20) NOT NULL,
    created_at integer NOT NULL
);


--
-- Name: user_grade_history_history_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.user_grade_history_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_grade_history_history_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.user_grade_history_history_id_seq OWNED BY kfood_app.user_grade_history.history_id;


--
-- Name: user_sessions; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.user_sessions (
    session_id character varying(36) NOT NULL,
    user_id integer NOT NULL,
    access_hash character varying(64) NOT NULL,
    refresh_hash character varying(64) NOT NULL,
    access_expires integer NOT NULL,
    refresh_expires integer NOT NULL,
    revoked boolean NOT NULL
);


--
-- Name: user_stats; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.user_stats (
    user_id integer NOT NULL,
    total_exp integer NOT NULL,
    streak integer NOT NULL,
    last_date character varying(10)
);


--
-- Name: users; Type: TABLE; Schema: kfood_app; Owner: -
--

CREATE TABLE kfood_app.users (
    user_id integer NOT NULL,
    email character varying(254) NOT NULL,
    nickname character varying(40) NOT NULL,
    verified boolean NOT NULL,
    created_at integer NOT NULL,
    nickname_configured boolean DEFAULT true NOT NULL,
    nickname_key character varying(64)
);


--
-- Name: users_user_id_seq; Type: SEQUENCE; Schema: kfood_app; Owner: -
--

CREATE SEQUENCE kfood_app.users_user_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_user_id_seq; Type: SEQUENCE OWNED BY; Schema: kfood_app; Owner: -
--

ALTER SEQUENCE kfood_app.users_user_id_seq OWNED BY kfood_app.users.user_id;


--
-- Name: challenge_missions mission_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_missions ALTER COLUMN mission_id SET DEFAULT nextval('kfood_app.challenge_missions_mission_id_seq'::regclass);


--
-- Name: challenge_records record_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_records ALTER COLUMN record_id SET DEFAULT nextval('kfood_app.challenge_records_record_id_seq'::regclass);


--
-- Name: combination_reviews review_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_reviews ALTER COLUMN review_id SET DEFAULT nextval('kfood_app.combination_reviews_review_id_seq'::regclass);


--
-- Name: combinations combination_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combinations ALTER COLUMN combination_id SET DEFAULT nextval('kfood_app.combinations_combination_id_seq'::regclass);


--
-- Name: community_comments comment_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_comments ALTER COLUMN comment_id SET DEFAULT nextval('kfood_app.community_comments_comment_id_seq'::regclass);


--
-- Name: community_posts post_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_posts ALTER COLUMN post_id SET DEFAULT nextval('kfood_app.community_posts_post_id_seq'::regclass);


--
-- Name: convenience_products product_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.convenience_products ALTER COLUMN product_id SET DEFAULT nextval('kfood_app.convenience_products_product_id_seq'::regclass);


--
-- Name: food_images image_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images ALTER COLUMN image_id SET DEFAULT nextval('kfood_app.food_images_image_id_seq'::regclass);


--
-- Name: foods food_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.foods ALTER COLUMN food_id SET DEFAULT nextval('kfood_app.foods_food_id_seq'::regclass);


--
-- Name: ingredients ingredient_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.ingredients ALTER COLUMN ingredient_id SET DEFAULT nextval('kfood_app.ingredients_ingredient_id_seq'::regclass);


--
-- Name: region_foods region_food_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.region_foods ALTER COLUMN region_food_id SET DEFAULT nextval('kfood_app.region_foods_region_food_id_seq'::regclass);


--
-- Name: regions region_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.regions ALTER COLUMN region_id SET DEFAULT nextval('kfood_app.regions_region_id_seq'::regclass);


--
-- Name: reviews review_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.reviews ALTER COLUMN review_id SET DEFAULT nextval('kfood_app.reviews_review_id_seq'::regclass);


--
-- Name: security_audit_logs audit_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.security_audit_logs ALTER COLUMN audit_id SET DEFAULT nextval('kfood_app.security_audit_logs_audit_id_seq'::regclass);


--
-- Name: travel_checks check_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_checks ALTER COLUMN check_id SET DEFAULT nextval('kfood_app.travel_checks_check_id_seq'::regclass);


--
-- Name: user_grade_history history_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_grade_history ALTER COLUMN history_id SET DEFAULT nextval('kfood_app.user_grade_history_history_id_seq'::regclass);


--
-- Name: users user_id; Type: DEFAULT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.users ALTER COLUMN user_id SET DEFAULT nextval('kfood_app.users_user_id_seq'::regclass);


--
-- Name: account_tokens account_tokens_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.account_tokens
    ADD CONSTRAINT account_tokens_pkey PRIMARY KEY (token_hash);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: challenge_missions challenge_missions_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_missions
    ADD CONSTRAINT challenge_missions_pkey PRIMARY KEY (mission_id);


--
-- Name: challenge_records challenge_records_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_records
    ADD CONSTRAINT challenge_records_pkey PRIMARY KEY (record_id);


--
-- Name: challenge_records challenge_records_user_id_mission_id_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_records
    ADD CONSTRAINT challenge_records_user_id_mission_id_key UNIQUE (user_id, mission_id);


--
-- Name: combination_items combination_items_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_items
    ADD CONSTRAINT combination_items_pkey PRIMARY KEY (combination_id, product_id);


--
-- Name: combination_reviews combination_reviews_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_reviews
    ADD CONSTRAINT combination_reviews_pkey PRIMARY KEY (review_id);


--
-- Name: combinations combinations_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combinations
    ADD CONSTRAINT combinations_pkey PRIMARY KEY (combination_id);


--
-- Name: community_comments community_comments_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_comments
    ADD CONSTRAINT community_comments_pkey PRIMARY KEY (comment_id);


--
-- Name: community_posts community_posts_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_posts
    ADD CONSTRAINT community_posts_pkey PRIMARY KEY (post_id);


--
-- Name: content_translations content_translations_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.content_translations
    ADD CONSTRAINT content_translations_pkey PRIMARY KEY (source_hash, language);


--
-- Name: convenience_products convenience_products_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.convenience_products
    ADD CONSTRAINT convenience_products_pkey PRIMARY KEY (product_id);


--
-- Name: food_images food_images_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images
    ADD CONSTRAINT food_images_pkey PRIMARY KEY (image_id);


--
-- Name: food_images food_images_sha256_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images
    ADD CONSTRAINT food_images_sha256_key UNIQUE (sha256);


--
-- Name: food_images food_images_source_url_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images
    ADD CONSTRAINT food_images_source_url_key UNIQUE (source_url);


--
-- Name: food_images food_images_storage_key_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images
    ADD CONSTRAINT food_images_storage_key_key UNIQUE (storage_key);


--
-- Name: food_ingredients food_ingredients_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_ingredients
    ADD CONSTRAINT food_ingredients_pkey PRIMARY KEY (food_id, ingredient_id);


--
-- Name: food_recipes food_recipes_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_recipes
    ADD CONSTRAINT food_recipes_pkey PRIMARY KEY (food_id);


--
-- Name: foods foods_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.foods
    ADD CONSTRAINT foods_pkey PRIMARY KEY (food_id);


--
-- Name: google_identities google_identities_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.google_identities
    ADD CONSTRAINT google_identities_pkey PRIMARY KEY (subject);


--
-- Name: google_identities google_identities_user_id_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.google_identities
    ADD CONSTRAINT google_identities_user_id_key UNIQUE (user_id);


--
-- Name: google_login_flows google_login_flows_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.google_login_flows
    ADD CONSTRAINT google_login_flows_pkey PRIMARY KEY (state_hash);


--
-- Name: ingredient_substitutions ingredient_substitutions_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.ingredient_substitutions
    ADD CONSTRAINT ingredient_substitutions_pkey PRIMARY KEY (ingredient_id, substitute_id);


--
-- Name: ingredients ingredients_name_ko_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.ingredients
    ADD CONSTRAINT ingredients_name_ko_key UNIQUE (name_ko);


--
-- Name: ingredients ingredients_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.ingredients
    ADD CONSTRAINT ingredients_pkey PRIMARY KEY (ingredient_id);


--
-- Name: region_foods region_foods_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.region_foods
    ADD CONSTRAINT region_foods_pkey PRIMARY KEY (region_food_id);


--
-- Name: regions regions_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.regions
    ADD CONSTRAINT regions_pkey PRIMARY KEY (region_id);


--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (review_id);


--
-- Name: reviews reviews_user_id_food_id_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.reviews
    ADD CONSTRAINT reviews_user_id_food_id_key UNIQUE (user_id, food_id);


--
-- Name: saved_combinations saved_combinations_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.saved_combinations
    ADD CONSTRAINT saved_combinations_pkey PRIMARY KEY (user_id, combination_id);


--
-- Name: search_sessions search_sessions_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.search_sessions
    ADD CONSTRAINT search_sessions_pkey PRIMARY KEY (search_id);


--
-- Name: security_audit_logs security_audit_logs_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.security_audit_logs
    ADD CONSTRAINT security_audit_logs_pkey PRIMARY KEY (audit_id);


--
-- Name: travel_checks travel_checks_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_checks
    ADD CONSTRAINT travel_checks_pkey PRIMARY KEY (check_id);


--
-- Name: travel_checks travel_checks_user_id_region_food_id_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_checks
    ADD CONSTRAINT travel_checks_user_id_region_food_id_key UNIQUE (user_id, region_food_id);


--
-- Name: travel_photos travel_photos_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_photos
    ADD CONSTRAINT travel_photos_pkey PRIMARY KEY (photo_id);


--
-- Name: travel_photos travel_photos_storage_key_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_photos
    ADD CONSTRAINT travel_photos_storage_key_key UNIQUE (storage_key);


--
-- Name: combination_reviews uq_combination_review_user; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_reviews
    ADD CONSTRAINT uq_combination_review_user UNIQUE (user_id, combination_id);


--
-- Name: combinations uq_combination_source_id; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combinations
    ADD CONSTRAINT uq_combination_source_id UNIQUE (source_combination_id);


--
-- Name: convenience_products uq_convenience_product_catalog_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.convenience_products
    ADD CONSTRAINT uq_convenience_product_catalog_key UNIQUE (catalog_key);


--
-- Name: food_images uq_food_images_source_image_id; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images
    ADD CONSTRAINT uq_food_images_source_image_id UNIQUE (source_image_id);


--
-- Name: foods uq_foods_source_food_id; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.foods
    ADD CONSTRAINT uq_foods_source_food_id UNIQUE (source_food_id);


--
-- Name: challenge_missions uq_mission_date_difficulty; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_missions
    ADD CONSTRAINT uq_mission_date_difficulty UNIQUE (mission_date, difficulty);


--
-- Name: user_credentials user_credentials_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_credentials
    ADD CONSTRAINT user_credentials_pkey PRIMARY KEY (user_id);


--
-- Name: user_foods user_foods_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_foods
    ADD CONSTRAINT user_foods_pkey PRIMARY KEY (user_id, food_id);


--
-- Name: user_grade_history user_grade_history_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_grade_history
    ADD CONSTRAINT user_grade_history_pkey PRIMARY KEY (history_id);


--
-- Name: user_sessions user_sessions_access_hash_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_sessions
    ADD CONSTRAINT user_sessions_access_hash_key UNIQUE (access_hash);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (session_id);


--
-- Name: user_sessions user_sessions_refresh_hash_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_sessions
    ADD CONSTRAINT user_sessions_refresh_hash_key UNIQUE (refresh_hash);


--
-- Name: user_stats user_stats_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_stats
    ADD CONSTRAINT user_stats_pkey PRIMARY KEY (user_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- Name: ix_account_tokens_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_account_tokens_user_id ON kfood_app.account_tokens USING btree (user_id);


--
-- Name: ix_challenge_records_season; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_challenge_records_season ON kfood_app.challenge_records USING btree (season);


--
-- Name: ix_challenge_records_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_challenge_records_user_id ON kfood_app.challenge_records USING btree (user_id);


--
-- Name: ix_combination_reviews_combination_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_combination_reviews_combination_id ON kfood_app.combination_reviews USING btree (combination_id);


--
-- Name: ix_combination_reviews_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_combination_reviews_user_id ON kfood_app.combination_reviews USING btree (user_id);


--
-- Name: ix_community_comments_food_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_community_comments_food_id ON kfood_app.community_comments USING btree (food_id);


--
-- Name: ix_community_comments_post_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_community_comments_post_id ON kfood_app.community_comments USING btree (post_id);


--
-- Name: ix_community_comments_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_community_comments_user_id ON kfood_app.community_comments USING btree (user_id);


--
-- Name: ix_community_posts_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_community_posts_user_id ON kfood_app.community_posts USING btree (user_id);


--
-- Name: ix_food_images_food_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_food_images_food_id ON kfood_app.food_images USING btree (food_id);


--
-- Name: ix_google_login_flows_expires_at; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_google_login_flows_expires_at ON kfood_app.google_login_flows USING btree (expires_at);


--
-- Name: ix_region_foods_region_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_region_foods_region_id ON kfood_app.region_foods USING btree (region_id);


--
-- Name: ix_reviews_food_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_reviews_food_id ON kfood_app.reviews USING btree (food_id);


--
-- Name: ix_reviews_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_reviews_user_id ON kfood_app.reviews USING btree (user_id);


--
-- Name: ix_travel_checks_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_travel_checks_user_id ON kfood_app.travel_checks USING btree (user_id);


--
-- Name: ix_travel_photos_check_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_travel_photos_check_id ON kfood_app.travel_photos USING btree (check_id);


--
-- Name: ix_user_grade_history_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_user_grade_history_user_id ON kfood_app.user_grade_history USING btree (user_id);


--
-- Name: ix_user_sessions_user_id; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE INDEX ix_user_sessions_user_id ON kfood_app.user_sessions USING btree (user_id);


--
-- Name: uq_users_nickname_key; Type: INDEX; Schema: kfood_app; Owner: -
--

CREATE UNIQUE INDEX uq_users_nickname_key ON kfood_app.users USING btree (nickname_key);


--
-- Name: account_tokens account_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.account_tokens
    ADD CONSTRAINT account_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: challenge_missions challenge_missions_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_missions
    ADD CONSTRAINT challenge_missions_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: challenge_missions challenge_missions_image_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_missions
    ADD CONSTRAINT challenge_missions_image_id_fkey FOREIGN KEY (image_id) REFERENCES kfood_app.food_images(image_id);


--
-- Name: challenge_records challenge_records_mission_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_records
    ADD CONSTRAINT challenge_records_mission_id_fkey FOREIGN KEY (mission_id) REFERENCES kfood_app.challenge_missions(mission_id);


--
-- Name: challenge_records challenge_records_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.challenge_records
    ADD CONSTRAINT challenge_records_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- Name: combination_items combination_items_combination_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_items
    ADD CONSTRAINT combination_items_combination_id_fkey FOREIGN KEY (combination_id) REFERENCES kfood_app.combinations(combination_id);


--
-- Name: combination_items combination_items_product_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_items
    ADD CONSTRAINT combination_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES kfood_app.convenience_products(product_id);


--
-- Name: combination_reviews combination_reviews_combination_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_reviews
    ADD CONSTRAINT combination_reviews_combination_id_fkey FOREIGN KEY (combination_id) REFERENCES kfood_app.combinations(combination_id) ON DELETE CASCADE;


--
-- Name: combination_reviews combination_reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.combination_reviews
    ADD CONSTRAINT combination_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: community_comments community_comments_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_comments
    ADD CONSTRAINT community_comments_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id) ON DELETE CASCADE;


--
-- Name: community_comments community_comments_post_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_comments
    ADD CONSTRAINT community_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES kfood_app.community_posts(post_id) ON DELETE CASCADE;


--
-- Name: community_comments community_comments_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_comments
    ADD CONSTRAINT community_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: community_posts community_posts_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.community_posts
    ADD CONSTRAINT community_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: food_images food_images_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_images
    ADD CONSTRAINT food_images_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: food_ingredients food_ingredients_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_ingredients
    ADD CONSTRAINT food_ingredients_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: food_ingredients food_ingredients_ingredient_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_ingredients
    ADD CONSTRAINT food_ingredients_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES kfood_app.ingredients(ingredient_id);


--
-- Name: food_recipes food_recipes_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.food_recipes
    ADD CONSTRAINT food_recipes_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: google_identities google_identities_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.google_identities
    ADD CONSTRAINT google_identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: google_login_flows google_login_flows_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.google_login_flows
    ADD CONSTRAINT google_login_flows_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: ingredient_substitutions ingredient_substitutions_ingredient_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.ingredient_substitutions
    ADD CONSTRAINT ingredient_substitutions_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES kfood_app.ingredients(ingredient_id);


--
-- Name: ingredient_substitutions ingredient_substitutions_substitute_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.ingredient_substitutions
    ADD CONSTRAINT ingredient_substitutions_substitute_id_fkey FOREIGN KEY (substitute_id) REFERENCES kfood_app.ingredients(ingredient_id);


--
-- Name: region_foods region_foods_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.region_foods
    ADD CONSTRAINT region_foods_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: region_foods region_foods_region_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.region_foods
    ADD CONSTRAINT region_foods_region_id_fkey FOREIGN KEY (region_id) REFERENCES kfood_app.regions(region_id);


--
-- Name: reviews reviews_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.reviews
    ADD CONSTRAINT reviews_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: reviews reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.reviews
    ADD CONSTRAINT reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- Name: saved_combinations saved_combinations_combination_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.saved_combinations
    ADD CONSTRAINT saved_combinations_combination_id_fkey FOREIGN KEY (combination_id) REFERENCES kfood_app.combinations(combination_id);


--
-- Name: saved_combinations saved_combinations_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.saved_combinations
    ADD CONSTRAINT saved_combinations_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- Name: search_sessions search_sessions_final_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.search_sessions
    ADD CONSTRAINT search_sessions_final_food_id_fkey FOREIGN KEY (final_food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: security_audit_logs security_audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.security_audit_logs
    ADD CONSTRAINT security_audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE SET NULL;


--
-- Name: travel_checks travel_checks_region_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_checks
    ADD CONSTRAINT travel_checks_region_food_id_fkey FOREIGN KEY (region_food_id) REFERENCES kfood_app.region_foods(region_food_id);


--
-- Name: travel_checks travel_checks_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_checks
    ADD CONSTRAINT travel_checks_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- Name: travel_photos travel_photos_check_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.travel_photos
    ADD CONSTRAINT travel_photos_check_id_fkey FOREIGN KEY (check_id) REFERENCES kfood_app.travel_checks(check_id) ON DELETE CASCADE;


--
-- Name: user_credentials user_credentials_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_credentials
    ADD CONSTRAINT user_credentials_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: user_foods user_foods_food_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_foods
    ADD CONSTRAINT user_foods_food_id_fkey FOREIGN KEY (food_id) REFERENCES kfood_app.foods(food_id);


--
-- Name: user_foods user_foods_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_foods
    ADD CONSTRAINT user_foods_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- Name: user_grade_history user_grade_history_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_grade_history
    ADD CONSTRAINT user_grade_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id) ON DELETE CASCADE;


--
-- Name: user_stats user_stats_user_id_fkey; Type: FK CONSTRAINT; Schema: kfood_app; Owner: -
--

ALTER TABLE ONLY kfood_app.user_stats
    ADD CONSTRAINT user_stats_user_id_fkey FOREIGN KEY (user_id) REFERENCES kfood_app.users(user_id);


--
-- PostgreSQL database dump complete
--

\unrestrict e2kco3NLSeHanfO5cgSM1P3AFUwGNWhdsgC86tZqaLfJtymsAjXABaJi3G1gYMx

