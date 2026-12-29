// Đặt từ khóa trong dấu ngoặc kép để các ký tự như , ( ) không làm hỏng cú pháp .or()
function buildKeywordFilter(keyword) {
    const pattern = `"%${keyword.replace(/[\\"]/g, "\\$&")}%"`;
    return ["title", "summary", "description"]
        .map((column) => `${column}.ilike.${pattern}`)
        .join(",");
}

async function fetchDataByTypes(types = ["products"]) {
    const { data, error } = await client
        .from("information")
        .select(
            `
            *,
            categories!information_category_id_fkey!inner(type)`
        )
        .in("categories.type", types)
        .order("id");

    if (error) {
        console.error(error);
        return [];
    }

    return (data ?? []).map(({ categories, ...info }) => ({
        ...info,
        type: categories?.type ?? null,
    }))
}

async function fetchDataById(id) {
    const { data, error } = await client
        .from("information")
        .select()
        .eq("id", id)
        .single();

    if (error) {
        console.error(error);
        return null;
    }

    return data;
}

async function subscribe(email) {
    const { error } = await client.from("subscriptions").insert({ email });
    if (error) throw error;
}

async function fetchTestimonials() {
    const { data, error } = await client
        .from("testimonials")
        .select(`*,
            user:users!testimonials_author_id_fkey(*)`);

    if (error) {
        console.error(error);
        return [];
    }

    return (data ?? []).map(({ user, ...info }) => ({
        ...info,
        name: user?.name ?? "Anonymous",
        email: user?.email ?? null,
    }));
}

async function fetchCategoriesByType(type = 'gallery') {
    const { data, error } = await client
        .from('categories')
        .select()
        .eq("type", type)
        .order("order");

    if (error) {
        console.error(error);
        return [];
    }

    return data;
}

async function fetchGallery() {
    return fetchDataByTypes(['gallery']);
}

async function fetchBlogsByCategoryId(
    keyword = "",
    categoryId = "All",
    page = 1,
    pageSize = 2
) {
    const safeCategoryId = Number(categoryId);
    const safePage = Math.max(1, Number(page) || 1);
    const safePageSize = Math.max(1, Number(pageSize) || 2);

    const from = (safePage - 1) * safePageSize;
    const to = from + safePageSize - 1;
    let query = client
        .from("information")
        .select(
            `
            id,
            title,
            category_id,
            author_id,
            thumbpath,
            summary,
            created_at,
            author:users!information_author_id_fkey(id, name),
            category:categories!information_category_id_fkey!inner (id, name, type),
            comments:comments!comments_blog_id_fkey(id)
            `,
            { count: "exact" },
        )
        .eq("category.type", "blogs")
        .order("created_at", { ascending: false });

    if (!Number.isNaN(safeCategoryId) && safeCategoryId > 0) {
        query = query.eq("category_id", safeCategoryId);
    }

    const textSearch = (keyword || "").trim();
    if (textSearch) {
        query = query.or(
            buildKeywordFilter(textSearch),
        );
    }
    const { data, error, count } = await query.range(from, to);
    const totalItems = count ?? 0;
    const pageCount = Math.ceil(totalItems / safePageSize);
    const prevPage = Math.max(1, safePage - 1);
    const nextPage = Math.min(pageCount, safePage + 1);
    if (error) {
        console.error(error);
        return {
            data: [],
            pagination: {
                currentPage: safePage,
                pageCount: 0,
                category: categoryId,
                size: 2,
                prevPage,
                nextPage,
                keyword,
            },
            error,
        };
    }

    return {
        data,
        pagination: {
            currentPage: safePage,
            pageCount,
            category: categoryId,
            size: 2,
            prevPage,
            nextPage,
            keyword,
        },
        error,
    };
}

async function fetchBlogById(id) {
    const { data, error } = await client
        .from("information")
        .select(
            `
            id,
            title,
            category_id,
            author_id,
            imagepath,
            description,
            created_at,
            author:users!information_author_id_fkey(id, name),
            category:categories!information_category_id_fkey!inner(id, name),
            comments:comments!comments_blog_id_fkey(
                id,
                message,
                created_at,
                author:users!comments_author_id_fkey(id, name)
            )`,
        )
        .eq("id", id)
        .order("created_at", { ascending: false, foreignTable: "comments" })
        .single();

    if (error) {
        console.error("Error fetching blog details", error);
        return null;
    }

    return data;
}

async function addComment(blogId, authorId, message) {
    const { error } = await client
        .from("comments")
        .insert({ blog_id: blogId, author_id: authorId, message });

    if (error) throw error;
}

async function sendMessage(name, email, subject, message) {
    const { error } = await client
        .from('contacts')
        .insert({ email, name, subject, message });

    if (error) throw error;
}

async function fetchDataByKeyword(keyword) {
    const textSearch = (keyword || "").trim();
    const excluded = [31, 32, 33, 34];

    let query = client
        .from('information')
        .select(
            `
            id,
            title,
            summary,
            thumbpath
            `,
        )
        .not("category_id", "in", `(${excluded.join(",")})`);

    if (textSearch) {
        query = query.or(
            buildKeywordFilter(textSearch)
        )
    }

    const { data, error } = await query;

    if (error) {
        console.error("Error searching data", error);
        return [];
    }

    return data;
}

async function supabaseSignup(email, password, name) {
    // name được lưu vào metadata để trigger trong data/setup.sql tự tạo dòng ở bảng users
    const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { name } },
    });
    if (error) throw error;

    // Chỉ ghi được vào bảng users khi đã có phiên đăng nhập (RLS)
    if (data.session) {
        const { error: profileError } = await client
            .from("users")
            .upsert({ id: data.user.id, name, email });
        if (profileError) throw profileError;
    }

    return data;
}

async function getCurrentSession() {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
}

client.auth.onAuthStateChange((event, session) => {
    // Không gọi API Supabase trực tiếp trong callback này vì có thể bị treo (deadlock)
    setTimeout(() => initAuthUI(session), 0);
});

async function initAuthUI(session) {
    const isLogin = Boolean(session?.user);

    document.querySelectorAll(".isLogout").forEach(item => item.classList.toggle("hidden", isLogin));
    document.querySelectorAll(".isLogin").forEach(item => item.classList.toggle("hidden", !isLogin));

    if (!isLogin) return;

    const { id, email } = session.user;
    const profile = await fetchUserProfile(id);

    const emailEl = document.querySelector('#profile-email');
    const nameEl = document.querySelector('#profile-name');
    const idEl = document.querySelector('#profile-id');
    if (emailEl) emailEl.value = email;
    if (nameEl) nameEl.value = profile?.name ?? "";
    if (idEl) idEl.value = id;
}

async function fetchUserProfile(id) {
    const { data, error } = await client
        .from("users")
        .select("name")
        .eq("id", id)
        .single();

    if (error) {
        console.error("Fetch User Profile Error", error);
        return null;
    }

    return data;
}

async function updateUserProfile(id, name) {
    const { error } = await client.from("users").update({ name }).eq("id", id);
    if (error) throw error;
}

async function supabaseLogout() {
    const { error } = await client.auth.signOut();
    if (error) throw error;
}

async function supabaseLogin(email, password) {
    const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
    });
    if (error) throw error;
    return data;
}
